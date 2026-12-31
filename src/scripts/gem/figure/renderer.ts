import { plain, programs } from "../gl";
import type { Backdrop, Rgb } from "../renderer";
import { COVER_VS } from "../shaders";
import type { FigureFiles } from "./load";
import { PARTS, type PropMesh } from "./props";
import type { Vec3 } from "./rig";
import {
  CHIP_FS,
  CHIP_VS,
  FIGURE_FS,
  FIGURE_VS,
  FLOOR_FS,
  SHADOW_FS,
  SHADOW_VS,
} from "./shaders";

// Desenha o boneco e os objetos dele no mesmo WebGL do rubi, em texturas que ele usa: a cor
// (com as bordas lisas), a profundidade, para a mão passar na frente da pedra, e a sombra
// no chão.

export interface FigureFrame {
  // Três linhas de matriz por osso, os do boneco e depois os dos objetos.
  bones: Float32Array<ArrayBuffer>;
  // Onde fica o chão do boneco e a altura dele, em unidades da cena.
  place: readonly [x: number, y: number, z: number, size: number];
  light: Vec3;
  ground: Rgb;
  night: number;
  // A pedra, em unidades da cena (raio zero: não está à vista), e o quanto ela ilumina.
  ruby: readonly [x: number, y: number, z: number, radius: number];
  glow: number;
  // Até quatro marcas de contato no chão: x, z, meia largura e meia profundidade.
  feet: Float32Array;
  // Batidas dadas na pedra, com a fração da próxima (negativo: sem lascas).
  strikes: number;
}

export interface FigureRenderer {
  resize(width: number, height: number, aspect: number): void;
  draw(frame: FigureFrame): Omit<Backdrop, "clip" | "edge">;
  // Devolve a memória das texturas do tamanho da janela; o próximo desenho as refaz.
  rest(): void;
}

export interface FigureOptions {
  eye: number;
  back: number;
  // Lado do mapa de sombra e o maior lado do desenho, em pixels.
  shadow: number;
  most: number;
  label: HTMLCanvasElement;
  ink: Rgb;
  props: PropMesh;
}

const CHIPS = 14 * 6;
const FEET = 4;

// Olha a cena de onde vem a luz: caixa reta em volta do boneco e do chão dele.
export function sunView(
  light: Vec3,
  [x, y, z, size]: FigureFrame["place"],
): Float32Array {
  const n = Math.hypot(...light);
  const f: Vec3 = [light[0] / n, light[1] / n, light[2] / n];
  const flat = Math.hypot(f[0], f[2]) || 1;
  const right: Vec3 = [f[2] / flat, 0, -f[0] / flat];
  const up: Vec3 = [
    f[1] * right[2] - f[2] * right[1],
    f[2] * right[0] - f[0] * right[2],
    f[0] * right[1] - f[1] * right[0],
  ];
  const reach = size * 0.82;
  const deep = size * 1.7;
  const middle: Vec3 = [x, y + size * 0.52, z];
  const at = (axis: Vec3) =>
    -(axis[0] * middle[0] + axis[1] * middle[1] + axis[2] * middle[2]);
  const row = (axis: Vec3, k: number) => [
    axis[0] * k,
    axis[1] * k,
    axis[2] * k,
    at(axis) * k,
  ];
  const rows = [
    row(right, 1 / reach),
    row(up, 1 / reach),
    row(f, -1 / deep),
    [0, 0, 0, 1],
  ];
  return new Float32Array(
    [0, 1, 2, 3].flatMap((col) => rows.map((line) => line[col]!)),
  );
}

export async function createFigure(
  gl: WebGL2RenderingContext,
  { data, color, relief }: FigureFiles,
  { eye, back, shadow, most, label, ink, props }: FigureOptions,
): Promise<FigureRenderer> {
  const { body, dark, floor, chip } = await programs(gl, {
    body: [FIGURE_VS, FIGURE_FS],
    dark: [SHADOW_VS, SHADOW_FS],
    floor: [COVER_VS, FLOOR_FS],
    chip: [CHIP_VS, CHIP_FS],
  });

  const empty = gl.createVertexArray();
  const attribute = (
    place: number,
    list: ArrayBufferView<ArrayBuffer>,
    size: number,
    type: number,
    whole = false,
  ) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, list, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(place);
    if (whole) gl.vertexAttribIPointer(place, size, type, 0, 0);
    else gl.vertexAttribPointer(place, size, type, type !== gl.FLOAT, 0, 0);
  };
  const shape = gl.createVertexArray();
  gl.bindVertexArray(shape);
  attribute(0, data.position, 3, gl.UNSIGNED_SHORT);
  attribute(1, data.normal, 2, gl.BYTE);
  attribute(2, data.uv, 2, gl.UNSIGNED_SHORT);
  attribute(3, data.joints, 4, gl.UNSIGNED_BYTE, true);
  attribute(4, data.weights, 4, gl.UNSIGNED_BYTE);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.index, gl.STATIC_DRAW);
  const things = gl.createVertexArray();
  gl.bindVertexArray(things);
  attribute(0, props.position, 3, gl.FLOAT);
  attribute(1, props.normal, 2, gl.BYTE);
  attribute(2, props.uv, 2, gl.UNSIGNED_SHORT);
  attribute(3, props.joints, 4, gl.UNSIGNED_BYTE, true);
  attribute(4, props.weights, 4, gl.UNSIGNED_BYTE);
  attribute(5, props.tint, 4, gl.UNSIGNED_BYTE);
  gl.bindVertexArray(empty);
  // O boneco não tem o atributo 5: tipo zero, com a cor vinda da textura.
  gl.vertexAttrib4f(5, 1, 1, 1, 0);
  function solid(one: { at(name: string): WebGLUniformLocation | null }) {
    gl.uniform4f(one.at("uFrom"), ...data.low, data.span);
    gl.bindVertexArray(shape);
    gl.drawElements(gl.TRIANGLES, data.index.length, gl.UNSIGNED_SHORT, 0);
    gl.uniform4f(one.at("uFrom"), 0, 0, 0, 1);
    gl.bindVertexArray(things);
    gl.drawArrays(gl.TRIANGLES, 0, props.count);
    gl.bindVertexArray(empty);
  }

  function texture(
    format: number,
    width: number,
    height: number,
    filter: number,
  ) {
    const made = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height);
    plain(gl, filter);
    return made;
  }
  // Com reduções prontas: de longe a textura não cintila.
  function picture(source: TexImageSource, format: number) {
    const made = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, format, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    plain(gl);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );
    const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
    if (sharp) {
      gl.texParameteri(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    }
    return made;
  }
  function buffer(parts: readonly [point: number, made: WebGLTexture][]) {
    const made = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, made);
    for (const [point, one] of parts) {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, point, gl.TEXTURE_2D, one, 0);
    }
    return made;
  }

  gl.activeTexture(gl.TEXTURE0);
  const colorMap = picture(color, gl.SRGB8_ALPHA8);
  const reliefMap = picture(relief, gl.RGBA8);
  const labelMap = picture(label, gl.RGBA8);
  color.close();
  relief.close();
  const many = data.bones.length + PARTS.length;
  const boneMap = texture(gl.RGBA32F, 3, many, gl.NEAREST);
  const map = texture(gl.DEPTH_COMPONENT24, shadow, shadow, gl.NEAREST);
  const mapBuffer = buffer([[gl.DEPTH_ATTACHMENT, map]]);
  gl.drawBuffers([gl.NONE]);
  // A mesma sombra lida de dois jeitos: já comparada e crua.
  const compared = gl.createSampler();
  const raw = gl.createSampler();
  for (const [one, filter] of [
    [compared, gl.LINEAR],
    [raw, gl.NEAREST],
  ] as const) {
    gl.samplerParameteri(one, gl.TEXTURE_MIN_FILTER, filter);
    gl.samplerParameteri(one, gl.TEXTURE_MAG_FILTER, filter);
    gl.samplerParameteri(one, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.samplerParameteri(one, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  gl.samplerParameteri(
    compared,
    gl.TEXTURE_COMPARE_MODE,
    gl.COMPARE_REF_TO_TEXTURE,
  );

  let size: [number, number] = [1, 1];
  let aspect = 1;
  let screen: {
    view: Omit<Backdrop, "clip" | "edge">;
    rough: WebGLFramebuffer;
    clean: WebGLFramebuffer;
    ground: WebGLFramebuffer;
    stores: WebGLRenderbuffer[];
    low: [number, number];
  } | null = null;

  function release() {
    if (!screen) return;
    const { view, rough, clean, ground, stores } = screen;
    [view.color, view.depth, view.floor].forEach((one) =>
      gl.deleteTexture(one),
    );
    [rough, clean, ground].forEach((one) => gl.deleteFramebuffer(one));
    stores.forEach((one) => gl.deleteRenderbuffer(one));
    screen = null;
  }

  function open() {
    if (screen) return screen;
    const [width, height] = size;
    const low: [number, number] = [Math.ceil(width / 2), Math.ceil(height / 2)];
    const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
    const rough = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, rough);
    const stores = (
      [
        [gl.RGBA8, gl.COLOR_ATTACHMENT0],
        [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT],
      ] as const
    ).map(([format, point]) => {
      const made = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, made);
      gl.renderbufferStorageMultisample(
        gl.RENDERBUFFER,
        samples,
        format,
        width,
        height,
      );
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, point, gl.RENDERBUFFER, made);
      return made;
    });
    gl.activeTexture(gl.TEXTURE4);
    const view = {
      color: texture(gl.RGBA8, width, height, gl.LINEAR),
      depth: texture(gl.DEPTH_COMPONENT24, width, height, gl.NEAREST),
      floor: texture(gl.RGBA8, ...low, gl.LINEAR),
    };
    screen = {
      view,
      rough,
      stores,
      low,
      clean: buffer([
        [gl.COLOR_ATTACHMENT0, view.color],
        [gl.DEPTH_ATTACHMENT, view.depth],
      ]),
      ground: buffer([[gl.COLOR_ATTACHMENT0, view.floor]]),
    };
    return screen;
  }

  return {
    rest: release,

    resize(width, height, next) {
      aspect = next;
      const k = Math.min(1, most / Math.max(width, height));
      size = [Math.round(width * k), Math.round(height * k)];
      release();
    },

    draw(frame) {
      const { view, rough, clean, ground, low } = open();
      const sun = sunView(frame.light, frame.place);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);

      const bind = (unit: number, one: WebGLTexture) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, one);
      };
      bind(9, boneMap);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        3,
        many,
        gl.RGBA,
        gl.FLOAT,
        frame.bones,
      );
      // Solta a sombra do quadro passado antes de desenhar nela.
      bind(4, labelMap);
      bind(5, labelMap);

      gl.bindFramebuffer(gl.FRAMEBUFFER, mapBuffer);
      gl.viewport(0, 0, shadow, shadow);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      dark.use();
      gl.uniform1i(dark.at("uBones"), 9);
      gl.uniformMatrix4fv(dark.at("uSun"), false, sun);
      gl.uniform4fv(dark.at("uPlace"), frame.place);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 2);
      solid(dark);
      gl.disable(gl.POLYGON_OFFSET_FILL);

      bind(4, map);
      gl.bindSampler(4, compared);
      bind(5, map);
      gl.bindSampler(5, raw);
      bind(6, colorMap);
      bind(7, reliefMap);
      bind(8, labelMap);

      gl.bindFramebuffer(gl.FRAMEBUFFER, rough);
      gl.viewport(0, 0, ...size);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      body.use();
      gl.uniform1i(body.at("uDark"), 4);
      gl.uniform1i(body.at("uDepth"), 5);
      gl.uniform1i(body.at("uColor"), 6);
      gl.uniform1i(body.at("uRelief"), 7);
      gl.uniform1i(body.at("uLabel"), 8);
      gl.uniform1i(body.at("uBones"), 9);
      gl.uniform3fv(body.at("uInk"), ink);
      gl.uniformMatrix4fv(body.at("uSun"), false, sun);
      gl.uniform4fv(body.at("uPlace"), frame.place);
      gl.uniform2f(body.at("uView"), aspect, 1);
      gl.uniform1f(body.at("uEye"), eye);
      const far = Math.hypot(...frame.light);
      gl.uniform3f(
        body.at("uToSun"),
        frame.light[0] / far,
        frame.light[1] / far,
        frame.light[2] / far,
      );
      gl.uniform3fv(body.at("uGround"), frame.ground);
      gl.uniform1f(body.at("uNight"), frame.night);
      gl.uniform4fv(body.at("uRuby"), frame.ruby);
      gl.uniform1f(body.at("uGlow"), frame.glow);
      solid(body);

      if (frame.strikes >= 0) {
        chip.use();
        gl.uniform2f(chip.at("uView"), aspect, 1);
        gl.uniform1f(chip.at("uEye"), eye);
        const [x, y, z] = frame.ruby;
        gl.uniform3f(chip.at("uFrom"), x, y, z);
        gl.uniform1f(chip.at("uScale"), frame.place[3]);
        gl.uniform1f(chip.at("uCut"), frame.strikes);
        gl.uniform1f(chip.at("uFloor"), frame.place[1]);
        gl.drawArrays(gl.TRIANGLES, 0, CHIPS * 3);
      }

      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rough);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, clean);
      const all = [0, 0, ...size] as const;
      gl.blitFramebuffer(
        ...all,
        ...all,
        gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT,
        gl.NEAREST,
      );
      gl.disable(gl.DEPTH_TEST);

      gl.bindFramebuffer(gl.FRAMEBUFFER, ground);
      gl.viewport(0, 0, ...low);
      floor.use();
      gl.uniform1i(floor.at("uDark"), 4);
      gl.uniform1i(floor.at("uDepth"), 5);
      gl.uniformMatrix4fv(floor.at("uSun"), false, sun);
      gl.uniform2f(floor.at("uView"), aspect, 1);
      gl.uniform1f(floor.at("uEye"), eye);
      gl.uniform1f(floor.at("uBack"), back);
      gl.uniform4fv(floor.at("uPlace"), frame.place);
      gl.uniform4fv(floor.at("uFeet[0]"), frame.feet, 0, FEET * 4);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindSampler(4, null);
      gl.bindSampler(5, null);
      return view;
    },
  };
}
