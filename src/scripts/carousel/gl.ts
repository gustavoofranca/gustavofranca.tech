// Cena WebGL 2 do carrossel: cada capa é uma faixa de 56 segmentos que o vertex shader
// curva em S (sobe à direita, desce à esquerda) e o fragment shader cobre de frisos de
// vidro com prisma perto das bordas. Os números são os do protótipo aprovado
// (docs/superpowers/prototipos/home-branca/modelo.html). Nada aqui toca o DOM da página
// além do canvas: quem decide o que desenhar e quando é index.ts.

export type StageBox = {
  width: number;
  height: number;
  cardWidth: number;
  cardTop: number;
  dpr: number;
};

export type StageFrame = {
  position: number;
  velocity: number;
  enter: number;
  count: number;
};

export type Stage = {
  resize(box: StageBox): void;
  setTexture(index: number, source: TexImageSource): void;
  draw(frame: StageFrame): void;
  destroy(): void;
};

export const CARD_GAP = 0.028;
const SEGMENTS = 56;
const ASPECT = 1.6;

const VERTEX = `#version 300 es
in vec2 a;
uniform vec2 res, size;
uniform float off, flatp, bend, lift, cy;
out vec3 g;
out float uu;
out float k;
void main() {
  float x = (a.x - .5) * size.x + off;
  float n = x / (res.x * .5);
  float s = clamp((abs(n) - flatp) / max(1.06 - flatp, .5), 0., 1.35);
  float t = s * s * (3. - 1.55 * s);
  float b = t * bend;
  x += sign(n) * b * size.x * .05;
  float h = size.y * (1. + .5 * abs(b));
  float y = cy + (a.y - .5) * h - sign(n) * b * lift;
  uu = a.x;
  g = vec3(y, y - a.y * h, h);
  k = abs(b);
  gl_Position = vec4(x / (res.x * .5), 1. - y / (res.y * .5), 0, 1);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec3 g;
in float uu;
in float k;
uniform sampler2D img;
uniform vec2 res;
uniform float dpr, power;
out vec4 o;
void main() {
  float x = gl_FragCoord.x / dpr, n = abs(x / res.x * 2. - 1.);
  float m = res.x < 760. ? 1. : 0.;
  float e = smoothstep(mix(.62, .84, m), mix(.98, 1., m), n) * power;
  vec2 uv = vec2(uu, (g.x - g.y) / g.z), dx = dFdx(uv), dy = dFdy(uv);
  float rw = mix(30., 11., m), q = fract(x / rw) - .5;
  float lens = q * abs(q) * 4.;
  uv.x -= lens * rw * abs(dx.x) * dpr * e * 2.1;
  uv.y += lens * .018 * e;
  float c = (.0025 + .0095 * e) * smoothstep(.0, .5, k) * power;
  vec2 d = vec2(c * .55, c);
  vec2 gx = dx * (1. + 2. * e), gy = dy * (1. + 2. * e);
  vec3 col = vec3(0.), w = vec3(0.);
  // Prisma: nove amostras; cinco no celular (mesmo desenho, menos custo por pixel).
  int taps = m > .5 ? 5 : 9;
  for (int i = 0; i < 9; i++) {
    if (i >= taps) break;
    float t = float(i) / float(taps - 1);
    vec3 a = clamp(vec3(1. - 2. * t, 1. - abs(2. * t - 1.), 2. * t - 1.), 0., 1.) + .04;
    col += a * textureGrad(img, uv + d * (2. * t - 1.) * 1.5, gx, gy).rgb;
    w += a;
  }
  col /= w;
  col *= 1. - .24 * clamp(k, 0., 1.);
  col *= 1. - .3 * e * smoothstep(.2, .5, q);
  col += .16 * e * smoothstep(.34, .5, -q);
  o = vec4(col, 1.);
}`;

const UNIFORMS = [
  "res",
  "size",
  "off",
  "flatp",
  "bend",
  "lift",
  "cy",
  "dpr",
  "power",
] as const;

const clamp = (x: number, min: number, max: number) =>
  Math.min(max, Math.max(min, x));
const mod = (a: number, n: number) => ((a % n) + n) % n;

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("sem shader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader) ?? "shader inválido");
  }
  return shader;
}

// Devolve null se não há WebGL 2 ou os shaders não compilam: o carrossel segue em lista.
// Sem placa de vídeo (desenho por software) o navegador recusa o contexto por causa de
// `failIfMajorPerformanceCaveat`: quadros de centenas de ms valem menos que a lista.
export function createStage(canvas: HTMLCanvasElement): Stage | null {
  const gl = canvas.getContext("webgl2", {
    antialias: true,
    alpha: true,
    premultipliedAlpha: true,
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;

  let program: WebGLProgram;
  const uniforms = {} as Record<
    (typeof UNIFORMS)[number],
    WebGLUniformLocation | null
  >;
  const buffer = gl.createBuffer();
  try {
    const created = gl.createProgram();
    if (!created) return null;
    program = created;
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  } catch {
    return null;
  }
  gl.useProgram(program);
  for (const name of UNIFORMS) {
    uniforms[name] = gl.getUniformLocation(program, name);
  }

  const vertices: number[] = [];
  for (let i = 0; i <= SEGMENTS; i++) {
    vertices.push(i / SEGMENTS, 0, i / SEGMENTS, 1);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
  const attribute = gl.getAttribLocation(program, "a");
  gl.enableVertexAttribArray(attribute);
  gl.vertexAttribPointer(attribute, 2, gl.FLOAT, false, 0, 0);

  const anisotropy = gl.getExtension("EXT_texture_filter_anisotropic");
  const textures = new Map<number, WebGLTexture>();
  let box: StageBox | null = null;

  return {
    resize(next) {
      box = next;
      canvas.width = Math.round(next.width * next.dpr);
      canvas.height = Math.round(next.height * next.dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },

    setTexture(index, source) {
      let texture = textures.get(index);
      if (!texture) {
        const created = gl.createTexture();
        if (!created) return;
        texture = created;
        textures.set(index, texture);
      }
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        source,
      );
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        gl.LINEAR_MIPMAP_LINEAR,
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (anisotropy) {
        gl.texParameterf(
          gl.TEXTURE_2D,
          anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,
          8,
        );
      }
    },

    draw({ position, velocity, enter, count }) {
      if (!box || box.width === 0 || count === 0) return;
      const { width, height, cardWidth, cardTop, dpr } = box;
      const cardHeight = cardWidth / ASPECT;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      // Ao entrar na tela as capas crescem de 82% a 100% e a curva liga junto.
      const zoom = 0.82 + 0.18 * enter;
      const w = cardWidth * zoom;
      const h = cardHeight * zoom;
      const step = w * (1 + CARD_GAP) + (1 - enter) * cardWidth * 0.12;
      gl.uniform2f(uniforms.res, width, height);
      gl.uniform2f(uniforms.size, w, h);
      gl.uniform1f(uniforms.flatp, w / width);
      gl.uniform1f(uniforms.lift, cardHeight * 0.3);
      gl.uniform1f(uniforms.cy, cardTop + cardHeight / 2);
      gl.uniform1f(uniforms.dpr, dpr);
      gl.uniform1f(uniforms.power, enter);
      gl.uniform1f(
        uniforms.bend,
        enter * (1 + clamp(Math.abs(velocity) * 0.09, 0, 0.4)),
      );
      for (let j = -2; j <= 2; j++) {
        const card = Math.round(position) + j;
        const offset = (card - position) * step;
        if (Math.abs(offset) - w / 2 > width * 0.56) continue;
        const texture = textures.get(mod(card, count));
        if (!texture) continue;
        gl.uniform1f(uniforms.off, offset);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, (SEGMENTS + 1) * 2);
      }
    },

    destroy() {
      for (const texture of textures.values()) gl.deleteTexture(texture);
      textures.clear();
      gl.deleteProgram(program);
      gl.deleteBuffer(buffer);
    },
  };
}
