import { Carving, type Outline } from "./cut";
import { plain, programs, type Program } from "./gl";
import { noiseTexture } from "./noise";
import { isSoftware } from "./pace";
import {
  COVER_VS,
  DOWN_FS,
  FINISH_FS,
  GEM_FS,
  LINE_FS,
  LINE_VS,
  PHOTON_FS,
  PHOTON_VS,
  ROCK_FS,
  SHADE_FS,
  UP_FS,
} from "./shaders";

// Desenha o rubi em WebGL2 puro: a pedra num alvo de alcance alto (HDR), as cáusticas e a
// sombra em meia resolução, o brilho por reduções sucessivas e a soma por cima da página.

export type Rgb = readonly [number, number, number];
type Mat3 = readonly number[];

export interface GemFrame {
  // Centro em unidades da cena: a janela tem altura 2, com o zero no meio.
  x: number;
  y: number;
  z: number;
  size: number;
  // Da pedra bruta (0) à pronta (1).
  cut: number;
  // Rotação da pedra para o mundo, por colunas.
  turn: Mat3;
  light: Rgb;
  // Cor da página em volta (linear) e quanto o estúdio está escuro (0 a 1).
  ground: Rgb;
  night: number;
  // O quanto a pedra escurece, para se destacar de um fundo da cor dela (0 a 1).
  deep: number;
  shadow: number;
  caustic: number;
  glow: number;
  fade: number;
  // Tudo parado há tantos quadros: em vez de trocar a imagem, soma mais uma amostra a ela.
  still?: number;
}

// Uma palavra gigante na janela, em frações dela, com a margem do contorno.
export interface Mark {
  word: number;
  left: number;
  top: number;
  width: number;
  height: number;
}

// O boneco da história, pintado antes dela no mesmo WebGL (figure/renderer.ts).
export interface Backdrop {
  color: WebGLTexture;
  depth: WebGLTexture;
  floor: WebGLTexture;
  // Embaixo e em cima do palco, em frações da janela contadas de baixo.
  clip: readonly [low: number, high: number];
  // Topo do capítulo de baixo: a altura do meio e quanto as pontas em ângulo descem.
  edge: readonly [height: number, drop: number];
}

export interface GemOptions {
  outline: Outline;
  bounces: number;
  photons: number;
  // Quanto da preparação já foi, de 0 a 1.
  progress?: (part: number) => void;
}

export const EYE = 5;
export const BACK = 0.9;
const ABSORB: Rgb = [0.24, 3.6, 1.85];
const FIRE = 0.035;
const SPREAD = 1.28;
const GLOW_STEPS = 6;
const NOISE_UNIT = 3;
// Quanto a pedra bruta passa do contorno da pronta, com folga.
const ROCK = 1.35;

interface Target {
  texture: WebGLTexture;
  buffer: WebGLFramebuffer;
  width: number;
  height: number;
}

export interface GemRenderer {
  // Resolve quando a casca da pedra bruta também puder ser desenhada. Até lá, com `cut`
  // menor que 1, a pedra sai com a forma bruta e as faces polidas.
  rough: Promise<void>;
  // Nome da placa de vídeo, quando o navegador conta.
  card: string;
  gl: WebGL2RenderingContext;
  resize(width: number, height: number, ratio: number): void;
  page(source: TexImageSource): void;
  // Contornos das palavras gigantes, em branco sobre preto.
  words(sources: readonly HTMLCanvasElement[]): void;
  // Apaga o que ficou no canvas, sem desenhar nada.
  clear(): void;
  draw(
    frame: GemFrame,
    marks?: readonly Mark[],
    backdrop?: Backdrop | null,
  ): void;
}

// Sequência que espalha bem as amostras (R2), de 0 a 1 em cada eixo.
const spread = (n: number): [number, number] => [
  (0.5 + n * 0.7548776662) % 1,
  (0.5 + n * 0.569840291) % 1,
];

export async function createGem(
  canvas: HTMLCanvasElement,
  { outline, bounces, photons, progress }: GemOptions,
): Promise<GemRenderer | null> {
  const context = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    depth: false,
    premultipliedAlpha: true,
    powerPreference: "high-performance",
    // Desenho por software travaria a página: fica a imagem parada.
    failIfMajorPerformanceCaveat: true,
  });
  if (!context?.getExtension("EXT_color_buffer_float")) return null;
  const info = context.getExtension("WEBGL_debug_renderer_info");
  const card = String(
    context.getParameter(
      info ? info.UNMASKED_RENDERER_WEBGL : context.RENDERER,
    ),
  );
  // Nem todo navegador recusa o desenho por software quando pedido acima.
  if (isSoftware(card)) return null;
  context.getExtension("EXT_float_blend");
  const gl = context;

  const { gem, shade, photon, down, up, finish, line } = await programs(
    gl,
    {
      gem: [COVER_VS, GEM_FS],
      shade: [COVER_VS, SHADE_FS],
      photon: [PHOTON_VS, PHOTON_FS],
      down: [COVER_VS, DOWN_FS],
      up: [COVER_VS, UP_FS],
      finish: [COVER_VS, FINISH_FS],
      line: [LINE_VS, LINE_FS],
    },
    progress,
  );

  const carving = new Carving(outline);
  function stage(one: Program) {
    one.use();
    gl.uniform1f(one.at("uEye"), EYE);
    gl.uniform1f(one.at("uBack"), BACK);
    gl.uniform1f(one.at("uFire"), FIRE);
    gl.uniform3fv(one.at("uAbsorb"), ABSORB);
    gl.uniform1i(one.at("uBounces"), bounces);
    gl.uniform1i(one.at("uNoise"), NOISE_UNIT);
  }
  // Fica ligada o tempo todo: ninguém mais usa essa unidade.
  gl.activeTexture(gl.TEXTURE0 + NOISE_UNIT);
  noiseTexture(gl);
  const solids = [gem, shade, photon];
  solids.forEach(stage);
  let rock: Program | undefined;
  let cutNow = -1;
  function carve(cut: number) {
    if (cut === cutNow) return;
    cutNow = cut;
    const { flat, count, polished } = carving.at(cut);
    for (const one of solids) {
      one.use();
      gl.uniform4fv(one.at("uPlanes[0]"), flat);
      gl.uniform1i(one.at("uCount"), count);
      gl.uniform1i(one.at("uPolished"), polished);
    }
  }

  gl.bindVertexArray(gl.createVertexArray());

  const pageTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, pageTexture);
  plain(gl);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([255, 255, 255, 255]),
  );
  // No lugar do boneco quando ele não está: um ponto vazio.
  const nothing = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, nothing);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1);
  plain(gl);

  function target(width: number, height: number): Target {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, width, height);
    plain(gl);
    const buffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      texture,
      0,
    );
    return { texture, buffer, width, height };
  }
  function drop(one: Target | undefined) {
    if (!one) return;
    gl.deleteTexture(one.texture);
    gl.deleteFramebuffer(one.buffer);
  }

  let stone: Target;
  let ground: Target;
  let soft: Target;
  let halves: Target[] = [];
  let outlines: WebGLTexture[] = [];
  let last: GemFrame | null = null;
  let count = 0;
  let aspect = 1;
  // Três cores e três batidas por feixe.
  const side = Math.floor(Math.sqrt(photons / 9));

  function into(one: Target | null) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, one?.buffer ?? null);
    gl.viewport(0, 0, one?.width ?? canvas.width, one?.height ?? canvas.height);
  }
  function read(
    one: Program,
    name: string,
    unit: number,
    texture: WebGLTexture,
  ) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(one.at(name), unit);
  }
  const cover = () => gl.drawArrays(gl.TRIANGLES, 0, 3);

  function place(one: Program, frame: GemFrame) {
    one.use();
    gl.uniform2f(one.at("uView"), aspect, 1);
    gl.uniform3f(one.at("uCenter"), frame.x, frame.y, frame.z);
    gl.uniform1f(one.at("uSize"), frame.size);
    gl.uniformMatrix3fv(one.at("uTurn"), false, frame.turn);
    gl.uniform3fv(one.at("uLight"), frame.light);
  }

  // Só a parte da tela onde a pedra pode estar.
  function frameStone(frame: GemFrame, one: Target) {
    const near = EYE / (EYE - frame.z - frame.size);
    const reach =
      Math.hypot(outline.width, outline.height) *
      frame.size *
      near *
      (frame.cut < 1 ? ROCK : 1.02);
    const cx = (frame.x * near) / aspect;
    const cy = frame.y * near;
    const x0 = Math.floor(((cx - reach / aspect) * 0.5 + 0.5) * one.width);
    const y0 = Math.floor(((cy - reach) * 0.5 + 0.5) * one.height);
    const x1 = Math.ceil(((cx + reach / aspect) * 0.5 + 0.5) * one.width);
    const y1 = Math.ceil(((cy + reach) * 0.5 + 0.5) * one.height);
    gl.scissor(x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0));
  }

  const rough = programs(gl, { made: [COVER_VS, ROCK_FS] }).then(({ made }) => {
    stage(made);
    solids.push(made);
    rock = made;
    // Refaz os planos e o quadro parado com o programa novo.
    cutNow = -1;
    last = null;
  });
  // Sem a casca a história continua, só que com a pedra polida.
  rough.catch(() => undefined);

  return {
    card,
    gl,
    rough,

    resize(width, height, ratio) {
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      aspect = width / height;
      last = null;
      drop(stone);
      drop(ground);
      drop(soft);
      halves.forEach(drop);
      stone = target(canvas.width, canvas.height);
      ground = target(
        Math.ceil(canvas.width / 2),
        Math.ceil(canvas.height / 2),
      );
      soft = target(Math.ceil(canvas.width / 4), Math.ceil(canvas.height / 4));
      halves = Array.from({ length: GLOW_STEPS }, (_, i) =>
        target(
          Math.max(1, canvas.width >> (i + 1)),
          Math.max(1, canvas.height >> (i + 1)),
        ),
      );
    },

    page(source) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, pageTexture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        source,
      );
    },

    words(sources) {
      outlines.forEach((texture) => gl.deleteTexture(texture));
      gl.activeTexture(gl.TEXTURE0);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      outlines = sources.map((source) => {
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        plain(gl);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.R8,
          gl.RED,
          gl.UNSIGNED_BYTE,
          source,
        );
        return texture;
      });
    },

    clear() {
      into(null);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },

    draw(frame, marks = [], backdrop = null) {
      gl.clearColor(0, 0, 0, 0);
      // Só o boneco à vista: a pedra não custa nada.
      if (backdrop && frame.fade === 0) last = null;
      else stoneLight(frame);
      compose(frame, marks, backdrop);
    },
  };

  // A pedra, a luz que ela joga em volta e o brilho, cada um na textura dele.
  function stoneLight(frame: GemFrame) {
    carve(frame.cut);
    const still = last ? (frame.still ?? 0) : 0;
    // As manchas de luz juntam alguns quadros, menos quanto mais a pedra anda.
    const moved = last
      ? Math.abs(frame.x - last.x) +
        Math.abs(frame.y - last.y) +
        Math.abs(frame.size - last.size) +
        Math.abs(frame.cut - last.cut)
      : 1;
    const fresh = still ? 1 / (still + 1) : Math.min(1, 0.16 + moved * 30);
    last = frame;
    count += 1;
    const shift = spread(count);

    into(stone);
    if (!still) gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.SCISSOR_TEST);
    frameStone(frame, stone);
    const solid = (frame.cut < 1 && rock) || gem;
    place(solid, frame);
    read(solid, "uPage", 0, pageTexture);
    gl.uniform3fv(solid.at("uGround"), frame.ground);
    gl.uniform1f(solid.at("uNight"), frame.night);
    gl.uniform1f(solid.at("uDeep"), frame.deep);
    gl.uniform2f(
      solid.at("uJitter"),
      still ? (shift[0] * 2 - 1) / stone.width : 0,
      still ? (shift[1] * 2 - 1) / stone.height : 0,
    );
    if (still) {
      gl.enable(gl.BLEND);
      gl.blendColor(0, 0, 0, fresh);
      gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
    }
    cover();
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);

    into(ground);
    gl.enable(gl.BLEND);
    gl.blendColor(0, 0, 0, fresh);
    // Apaga um pouco do que havia: só o fator de destino conta aqui.
    gl.blendFunc(gl.ZERO, gl.ONE_MINUS_CONSTANT_ALPHA);
    down.use();
    read(down, "uFrom", 0, pageTexture);
    cover();
    place(photon, frame);
    gl.uniform2fv(photon.at("uShift"), shift);
    gl.uniform1f(photon.at("uSpread"), SPREAD);
    gl.uniform1f(photon.at("uSide"), side);
    gl.uniform2f(photon.at("uPixels"), ground.width, ground.height);
    gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE);
    gl.drawArrays(gl.POINTS, 0, side * side * 9);
    gl.disable(gl.BLEND);

    // Metade para um quarto: some a emenda entre as manchas. A sombra vai no alfa.
    into(soft);
    down.use();
    gl.uniform1f(down.at("uCut"), 0);
    read(down, "uFrom", 0, ground.texture);
    cover();
    gl.colorMask(false, false, false, true);
    place(shade, frame);
    cover();
    gl.colorMask(true, true, true, true);

    down.use();
    halves.forEach((half, i) => {
      into(half);
      read(down, "uFrom", 0, i === 0 ? stone.texture : halves[i - 1]!.texture);
      gl.uniform1f(down.at("uCut"), i === 0 ? 1.1 : 0);
      cover();
    });
    up.use();
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = halves.length - 1; i > 0; i -= 1) {
      into(halves[i - 1]!);
      read(up, "uFrom", 0, halves[i]!.texture);
      cover();
    }
    gl.disable(gl.BLEND);
  }

  // Junta tudo por cima da página.
  function compose(
    frame: GemFrame,
    marks: readonly Mark[],
    backdrop: Backdrop | null,
  ) {
    into(null);
    gl.clear(gl.COLOR_BUFFER_BIT);
    finish.use();
    read(finish, "uBody", 4, backdrop?.color ?? nothing);
    read(finish, "uDeep", 5, backdrop?.depth ?? nothing);
    read(finish, "uFloor", 6, backdrop?.floor ?? nothing);
    gl.uniform2fv(finish.at("uClip"), backdrop?.clip ?? [0, 1]);
    gl.uniform2fv(finish.at("uEdge"), backdrop?.edge ?? [-1, 0]);
    gl.uniform1f(finish.at("uAway"), EYE - frame.z);
    read(finish, "uGem", 0, stone.texture);
    read(finish, "uShade", 1, soft.texture);
    read(finish, "uBloom", 2, halves[0]!.texture);
    const paper = frame.ground.map((c) => Math.max(c, 0.09)) as [
      number,
      number,
      number,
    ];
    gl.uniform3fv(finish.at("uPaper"), paper);
    gl.uniform1f(finish.at("uShadow"), frame.shadow);
    gl.uniform1f(finish.at("uCaustic"), frame.caustic);
    gl.uniform1f(finish.at("uGlow"), frame.glow);
    gl.uniform1f(finish.at("uDay"), 1 - frame.night);
    gl.uniform1f(finish.at("uFade"), frame.fade);
    cover();

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    line.use();
    gl.uniform1f(line.at("uFade"), frame.fade);
    for (const mark of marks) {
      const texture = outlines[mark.word];
      if (!texture) continue;
      read(line, "uWord", 0, texture);
      read(line, "uGem", 1, stone.texture);
      read(line, "uBody", 4, backdrop?.color ?? nothing);
      gl.uniform4f(
        line.at("uBox"),
        mark.left * 2 - 1,
        1 - (mark.top + mark.height) * 2,
        mark.width * 2,
        mark.height * 2,
      );
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disable(gl.BLEND);
  }
}
