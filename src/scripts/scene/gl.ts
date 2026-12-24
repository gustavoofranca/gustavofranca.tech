import type { Piece } from "./kit";

// Desenho da cena em WebGL2, sem biblioteca: uma malha só, repetida por peça (instancing),
// com luz de estúdio, sombra e reflexo. Three.js custaria mais que o orçamento inteiro da
// home (docs/adr/0009-peças.md).

const FLOATS = 20;
const ARC = 11;
const FILLET = 3;
// Emendas a mais nos lados compridos: é onde a peça dobra.
const JOINTS = 9;

const VERTEX = `#version 300 es
layout(location=0) in vec4 aDir;
layout(location=1) in vec4 aRing;
layout(location=2) in vec4 iPos;
layout(location=3) in vec4 iTurn;
layout(location=4) in vec4 iHalf;
layout(location=5) in vec4 iColor;
layout(location=6) in vec4 iShape;
uniform mat4 uView;
uniform mat4 uLightView;
out vec3 vPos;
out vec3 vNormal;
out vec3 vColor;
out vec3 vShadow;
vec3 turn(vec4 q, vec3 v){ return v + 2.0*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
void main(){
  float corner = iPos.w, edge = iHalf.w;
  vec3 local = vec3(
    aDir.xy*(iHalf.xy - corner) + aDir.zw*(aRing.w*(corner - edge) + aRing.x*edge),
    aRing.z*(iHalf.z - edge + edge*aRing.y));
  vec3 normal = vec3(aDir.zw*aRing.x, aRing.z*aRing.y);
  local.x += iShape.y*local.y;
  normal = normalize(vec3(normal.x, normal.y - iShape.y*normal.x, normal.z));
  float bend = iShape.x;
  if (abs(bend) > .0001) {
    float a = local.y*bend, c = cos(a), s = sin(a), far = 1.0/bend + local.x;
    local.xy = vec2(far*c - 1.0/bend, far*s);
    normal.xy = vec2(normal.x*c - normal.y*s, normal.x*s + normal.y*c);
  }
  vPos = iPos.xyz + turn(iTurn, local);
  vNormal = turn(iTurn, normal);
  vColor = iColor.rgb;
  vec4 lit = uLightView*vec4(vPos + vNormal*0.02, 1.0);
  vShadow = lit.xyz*0.5 + 0.5;
  gl_Position = uView*vec4(vPos, 1.0);
}`;

const SHADOW = `
uniform highp sampler2DShadow uMap;
uniform float uSoft;
const vec2 TAPS[12] = vec2[](
  vec2(-.326,-.406),vec2(-.840,-.074),vec2(-.696,.457),vec2(-.203,.621),
  vec2(.962,-.195),vec2(.473,-.480),vec2(.519,.767),vec2(.185,-.893),
  vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.792,-.598));
float light(vec3 at, float soft){
  float spin = 6.2831*fract(52.9829*fract(dot(gl_FragCoord.xy, vec2(.06711,.00584))));
  mat2 turn = mat2(cos(spin), sin(spin), -sin(spin), cos(spin));
  float sum = 0.0;
  for (int i = 0; i < 12; i++) sum += texture(uMap, vec3(at.xy + turn*TAPS[i]*soft, at.z));
  return sum/12.0;
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec3 vPos;
in vec3 vNormal;
in vec3 vColor;
in vec3 vShadow;
uniform vec3 uEye;
uniform vec3 uLight;
uniform vec3 uGround;
out vec4 color;
${SHADOW}
float panel(vec3 ray, vec3 at, vec2 size, float blur){
  vec3 side = normalize(cross(vec3(0,1,0), at));
  vec3 up = cross(at, side);
  float facing = dot(ray, at);
  vec2 p = abs(vec2(dot(ray, side), dot(ray, up))/max(facing, .001)) - size;
  return step(0.0, facing)*smoothstep(blur, -blur, p.x)*smoothstep(blur, -blur, p.y);
}
void main(){
  vec3 n = normalize(vNormal);
  vec3 eye = normalize(uEye - vPos);
  vec3 ray = reflect(-eye, n);
  float facing = max(dot(n, uLight), 0.0);
  float lit = facing > 0.0 ? light(vShadow, uSoft)*smoothstep(0.0, .25, facing) : 0.0;
  float sky = n.y*.5 + .5;
  vec3 ambient = mix(uGround*.4 + .08, vec3(.74), sky);
  vec3 body = vColor*(ambient + vec3(1.02,1.0,.98)*facing*lit*1.02);
  float rim = pow(1.0 - max(dot(n, eye), 0.0), 5.0);
  float shine = .014 + .24*rim;
  vec3 room = mix(uGround*.35, vec3(.5), smoothstep(-.35, .8, ray.y));
  vec3 gleam = vec3(3.0)*panel(ray, normalize(vec3(-.55,.75,.6)), vec2(.42,.3), .07)*mix(.35, 1.0, lit);
  gleam += vec3(1.4)*panel(ray, normalize(vec3(.95,.2,.35)), vec2(.1,.75), .08);
  vec3 total = body + room*shine + gleam*(.04 + .3*rim);
  total = total/(1.0 + max(total - .82, 0.0)*.55);
  color = vec4(pow(clamp(total, 0.0, 1.0), vec3(1.0/2.2)), 1.0);
}`;

const FLOOR_VERTEX = `#version 300 es
layout(location=0) in vec2 aAt;
uniform mat4 uView;
uniform mat4 uLightView;
uniform vec3 uCenter;
uniform vec3 uSide;
uniform vec3 uDeep;
out vec3 vShadow;
out vec2 vAt;
void main(){
  vec3 at = uCenter + uSide*aAt.x + uDeep*aAt.y;
  vAt = aAt;
  vShadow = (uLightView*vec4(at, 1.0)).xyz*0.5 + 0.5;
  gl_Position = uView*vec4(at, 1.0);
}`;

const FLOOR_FRAGMENT = `#version 300 es
precision highp float;
in vec3 vShadow;
in vec2 vAt;
uniform float uDark;
out vec4 color;
${SHADOW}
void main(){
  float shade = 1.0 - light(vShadow, uSoft*2.6);
  float near = 1.0 - light(vShadow, uSoft*.9);
  float fade = smoothstep(1.0, .45, length(vAt));
  color = vec4(0.0, 0.0, 0.0, (shade*.6 + near*.4)*fade*uDark);
}`;

const DEPTH_FRAGMENT = `#version 300 es
precision mediump float;
void main(){}`;

function compile(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("WebGL sem shader");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return program;
}

function linked(gl: WebGL2RenderingContext, program: WebGLProgram) {
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(
      gl.getProgramInfoLog(program) ?? "WebGL: programa inválido",
    );
  }
  const names = new Map<string, WebGLUniformLocation | null>();
  return (name: string) => {
    if (!names.has(name)) names.set(name, gl.getUniformLocation(program, name));
    return names.get(name) ?? null;
  };
}

// Uma volta do retângulo arredondado (colunas) por fileiras que vão do meio da frente ao
// meio do fundo. `aDir`: canto e direção; `aRing`: seno e cosseno do chanfro, lado e se já
// saiu do centro do canto.
function mesh(): { vertices: Float32Array; indices: Uint16Array } {
  const columns: number[][] = [];
  const corners = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ];
  corners.forEach(([sx = 1, sy = 1], quarter) => {
    for (let i = 0; i <= ARC; i += 1) {
      const angle = ((quarter + i / ARC) * Math.PI) / 2;
      columns.push([sx, sy, Math.cos(angle), Math.sin(angle)]);
    }
    // Do canto de cima ao de baixo, nos dois lados.
    if (quarter % 2 === 1) {
      const down = quarter === 1 ? 1 : -1;
      for (let i = 1; i < JOINTS; i += 1) {
        columns.push([sx, down * (1 - (2 * i) / JOINTS), -down, 0]);
      }
    }
  });
  const rows: number[][] = [[0, 1, 1, 0]];
  for (const side of [1, -1]) {
    for (let i = 0; i <= FILLET; i += 1) {
      const step = side === 1 ? FILLET - i : i;
      const angle = ((step / FILLET) * Math.PI) / 2;
      rows.push([Math.cos(angle), Math.sin(angle), side, 1]);
    }
  }
  rows.push([0, 1, -1, 0]);
  const vertices = new Float32Array(
    rows.flatMap((row) => columns.flatMap((column) => [...column, ...row])),
  );
  const wide = columns.length;
  const indices: number[] = [];
  for (let row = 0; row < rows.length - 1; row += 1) {
    for (let i = 0; i < wide; i += 1) {
      const a = row * wide + i;
      const b = row * wide + ((i + 1) % wide);
      indices.push(a, a + wide, b, b, a + wide, b + wide);
    }
  }
  // Miolo da frente e do fundo: faixas entre o lado esquerdo e o direito.
  const pick = (side: number) =>
    columns
      .map(([sx = 0, sy = 0, dx = 0], index) => ({ sx, sy, dx, index }))
      .filter(({ sx, dx }) => sx === side && Math.abs(dx) > 0.999)
      .sort((a, b) => b.sy - a.sy)
      .map(({ index }) => index);
  const left = pick(-1);
  const right = pick(1);
  const last = (rows.length - 1) * wide;
  for (let i = 0; i < left.length - 1; i += 1) {
    const [a = 0, b = 0, c = 0, d = 0] = [
      right[i],
      left[i],
      left[i + 1],
      right[i + 1],
    ];
    indices.push(a, b, c, a, c, d);
    indices.push(last + a, last + c, last + b, last + a, last + d, last + c);
  }
  return { vertices, indices: new Uint16Array(indices) };
}

type Mat4 = Float32Array<ArrayBuffer>;

// Câmera de frente para o plano z = 0, com a altura da janela valendo 2 unidades.
export const EYE = 5.4;
function perspective(aspect: number): Mat4 {
  const near = EYE - 3.4;
  const far = EYE + 5;
  // Coordenadas de vista: z' = z - EYE.
  return new Float32Array([
    EYE / aspect,
    0,
    0,
    0,
    0,
    EYE,
    0,
    0,
    0,
    0,
    (far + near) / (near - far),
    -1,
    0,
    0,
    (2 * far * near) / (near - far) - (EYE * (far + near)) / (near - far),
    EYE,
  ]);
}

type Vec3 = readonly [number, number, number];
const LIGHT: Vec3 = (() => {
  const [x, y, z] = [-0.42, 0.78, 0.62];
  const size = Math.hypot(x, y, z);
  return [x / size, y / size, z / size];
})();

// Luz paralela enquadrando um raio em volta do centro.
function lightView(center: Vec3, radius: number): Mat4 {
  const [lx, ly, lz] = LIGHT;
  const flat = Math.hypot(lx, lz);
  const side: Vec3 = [lz / flat, 0, -lx / flat];
  const up: Vec3 = [
    ly * side[2] - lz * side[1],
    lz * side[0] - lx * side[2],
    lx * side[1] - ly * side[0],
  ];
  const dot = (a: Vec3) =>
    a[0] * center[0] + a[1] * center[1] + a[2] * center[2];
  const s = 1 / radius;
  const depth = 1 / (radius * 2.2);
  return new Float32Array([
    side[0] * s,
    up[0] * s,
    -lx * depth,
    0,
    side[1] * s,
    up[1] * s,
    -ly * depth,
    0,
    side[2] * s,
    up[2] * s,
    -lz * depth,
    0,
    -dot(side) * s,
    -dot(up) * s,
    dot(LIGHT) * depth,
    1,
  ]);
}

export interface Floor {
  center: Vec3;
  side: Vec3;
  deep: Vec3;
  dark: number;
}

export interface Renderer {
  resize(width: number, height: number, ratio: number): void;
  draw(
    pieces: readonly Piece[],
    count: number,
    ground: Vec3,
    floor: Floor | null,
  ): void;
  dispose(): void;
}

export function createRenderer(
  canvas: HTMLCanvasElement,
  size: number,
  mapSize: number,
): Renderer | null {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
    powerPreference: "low-power",
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;

  const solid = compile(gl, VERTEX, FRAGMENT);
  const depth = compile(gl, VERTEX, DEPTH_FRAGMENT);
  const floorProgram = compile(gl, FLOOR_VERTEX, FLOOR_FRAGMENT);
  const solidAt = linked(gl, solid);
  const depthAt = linked(gl, depth);
  const floorAt = linked(gl, floorProgram);

  const shape = mesh();
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, shape.vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, shape.indices, gl.STATIC_DRAW);
  for (const slot of [0, 1]) {
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, 4, gl.FLOAT, false, 32, slot * 16);
  }
  const data = new Float32Array(size * FLOATS);
  const instances = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, instances);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  for (let slot = 0; slot < FLOATS / 4; slot += 1) {
    gl.enableVertexAttribArray(slot + 2);
    gl.vertexAttribPointer(slot + 2, 4, gl.FLOAT, false, FLOATS * 4, slot * 16);
    gl.vertexAttribDivisor(slot + 2, 1);
  }

  const floorVao = gl.createVertexArray();
  gl.bindVertexArray(floorVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const map = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, map);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, mapSize, mapSize);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_COMPARE_MODE,
    gl.COMPARE_REF_TO_TEXTURE,
  );
  const target = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.DEPTH_ATTACHMENT,
    gl.TEXTURE_2D,
    map,
    0,
  );
  gl.drawBuffers([gl.NONE]);

  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  let view = perspective(1);

  function upload(pieces: readonly Piece[], count: number) {
    let low: [number, number, number] = [9, 9, 9];
    let high: [number, number, number] = [-9, -9, -9];
    for (let i = 0; i < count; i += 1) {
      const p = pieces[i]!;
      const at = i * FLOATS;
      data[at] = p.x;
      data[at + 1] = p.y;
      data[at + 2] = p.z;
      data[at + 3] = p.corner;
      data[at + 4] = p.qx;
      data[at + 5] = p.qy;
      data[at + 6] = p.qz;
      data[at + 7] = p.qw;
      data[at + 8] = p.hx;
      data[at + 9] = p.hy;
      data[at + 10] = p.hz;
      data[at + 11] = p.edge;
      data[at + 12] = p.red;
      data[at + 13] = p.green;
      data[at + 14] = p.blue;
      data[at + 16] = p.bend;
      data[at + 17] = p.lean;
      if (p.hx <= 0) continue;
      const reach = Math.max(p.hx, p.hy, p.hz);
      low = [
        Math.min(low[0], p.x - reach),
        Math.min(low[1], p.y - reach),
        Math.min(low[2], p.z - reach),
      ];
      high = [
        Math.max(high[0], p.x + reach),
        Math.max(high[1], p.y + reach),
        Math.max(high[2], p.z + reach),
      ];
    }
    gl!.bindBuffer(gl!.ARRAY_BUFFER, instances);
    gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, data, 0, count * FLOATS);
    const center: Vec3 = [
      (low[0] + high[0]) / 2,
      (low[1] + high[1]) / 2,
      (low[2] + high[2]) / 2,
    ];
    const radius =
      Math.hypot(high[0] - low[0], high[1] - low[1], high[2] - low[2]) / 2;
    return { center, radius: Math.max(0.1, radius) };
  }

  return {
    resize(width, height, ratio) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      view = perspective(width / height);
    },

    draw(pieces, count, ground, floor) {
      const { center, radius } = upload(pieces, count);
      const lit = lightView(center, radius);
      const elements = shape.indices.length;
      // Meia-sombra em unidades da cena: não muda de cara quando o objeto cresce.
      const soft = 0.011 / radius + 1 / mapSize;

      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, mapSize, mapSize);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(depth);
      gl.uniformMatrix4fv(depthAt("uView"), false, lit);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(2, 4);
      gl.bindVertexArray(vao);
      gl.drawElementsInstanced(
        gl.TRIANGLES,
        elements,
        gl.UNSIGNED_SHORT,
        0,
        count,
      );
      gl.disable(gl.POLYGON_OFFSET_FILL);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.bindTexture(gl.TEXTURE_2D, map);

      gl.useProgram(solid);
      gl.uniformMatrix4fv(solidAt("uView"), false, view);
      gl.uniformMatrix4fv(solidAt("uLightView"), false, lit);
      gl.uniform3f(solidAt("uEye"), 0, 0, EYE);
      gl.uniform3f(solidAt("uLight"), ...LIGHT);
      gl.uniform3f(solidAt("uGround"), ...ground);
      gl.uniform1f(solidAt("uSoft"), soft);
      gl.drawElementsInstanced(
        gl.TRIANGLES,
        elements,
        gl.UNSIGNED_SHORT,
        0,
        count,
      );

      if (floor && floor.dark > 0.004) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.disable(gl.CULL_FACE);
        gl.useProgram(floorProgram);
        gl.uniformMatrix4fv(floorAt("uView"), false, view);
        gl.uniformMatrix4fv(floorAt("uLightView"), false, lit);
        gl.uniform3f(floorAt("uCenter"), ...floor.center);
        gl.uniform3f(floorAt("uSide"), ...floor.side);
        gl.uniform3f(floorAt("uDeep"), ...floor.deep);
        gl.uniform1f(floorAt("uDark"), floor.dark);
        gl.uniform1f(floorAt("uSoft"), soft);
        gl.bindVertexArray(floorVao);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.enable(gl.CULL_FACE);
      }
    },

    dispose() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
