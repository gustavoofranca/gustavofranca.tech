// GLSL do rubi. As contas de luz ficam em TRACE, que o desenho da pedra e o lançamento de
// fótons das cáusticas dividem.

export const MAX_PLANES = 112;

const HEAD = `#version 300 es
precision highp float;
precision highp int;
`;

// Raio contra a pedra, no espaço dela. Os planos são poucos: testar todos sai mais barato
// que qualquer estrutura de busca.
const TRACE = `
uniform vec4 uPlanes[${MAX_PLANES}];
uniform int uCount;
uniform int uPolished; // daqui em diante o plano é casca da pedra bruta, ainda fosca
int face;              // o último plano tocado

// Entrada: o último plano cruzado de fora para dentro.
bool enter(vec3 o, vec3 d, out float t, out vec3 n) {
  float near = -1e9, far = 1e9;
  n = vec3(0.);
  for (int i = 0; i < uCount; i++) {
    vec4 p = uPlanes[i];
    float k = dot(p.xyz, d);
    float s = p.w - dot(p.xyz, o);
    if (k < 0.) { float h = s / k; if (h > near) { near = h; n = p.xyz; face = i; } }
    else if (k > 0.) far = min(far, s / k);
    else if (s < 0.) return false;
  }
  t = near;
  return near < far && near > 0.;
}

// Saída: o primeiro plano cruzado de dentro para fora. \`edge\` é a distância até a faceta
// vizinha: perto de zero, o raio bateu numa aresta.
float leave(vec3 o, vec3 d, out vec3 n, out float edge) {
  float best = 1e9, second = 1e9;
  vec4 hit = vec4(0., 0., 1., 0.), next = hit;
  for (int i = 0; i < uCount; i++) {
    vec4 p = uPlanes[i];
    float k = dot(p.xyz, d);
    if (k <= 1e-5) continue;
    float h = (p.w - dot(p.xyz, o)) / k;
    if (h < best) { second = best; next = hit; best = h; hit = p; face = i; }
    else if (h < second) { second = h; next = p; }
  }
  best = max(best, 0.);
  n = hit.xyz;
  edge = (next.w - dot(next.xyz, o + d * best)) / max(length(cross(n, next.xyz)), 1e-3);
  return best;
}

// Fresnel de um dielétrico; \`c\` é o cosseno do lado de fora e \`ct\` o de dentro.
float fresnel(float c, float ct, float ior) {
  float a = (c - ior * ct) / (c + ior * ct);
  float b = (ior * c - ct) / (ior * c + ct);
  return clamp(.5 * (a * a + b * b), 0., 1.);
}
`;

const CAMERA = `
uniform vec2 uView;   // meia largura e meia altura da janela, em unidades (altura = 1)
uniform float uEye;   // distância do olho ao plano da página
uniform float uBack;  // quanto a página fica atrás da pedra
uniform vec3 uCenter; // centro da pedra
uniform float uSize;
uniform mat3 uTurn;   // da pedra para o mundo
uniform vec3 uLight;  // posição da luz principal
`;

export const COVER_VS = `${HEAD}
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = p;
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`;

// A pedra. Com ROUGH ela também sabe desenhar a casca da pedra bruta: são contas que quase
// dobram a compilação, então vão num segundo programa, que chega depois do primeiro quadro.
const gem = (rough: boolean) => `${HEAD}${rough ? "#define ROUGH\n" : ""}
${CAMERA}
${TRACE}
uniform sampler2D uPage;
uniform vec3 uGround;   // cor da página em volta, linear
uniform float uNight;   // 0 = estúdio claro, 1 = escuro
uniform float uDeep;    // 1 em página rubi: pedra quase granada, com as arestas acesas
uniform vec3 uAbsorb;
uniform float uFire;    // abertura das cores na saída
uniform int uBounces;
uniform vec2 uJitter;
in vec2 vUv;
out vec4 color;

const float IOR = 1.77;

float box(vec2 p, vec2 half_, float soft) {
  vec2 q = smoothstep(half_ + soft, half_ - soft, abs(p));
  return q.x * q.y;
}

// Painel de luz visto na direção \`d\`: retângulo de bordas macias em volta de \`to\`.
float panel(vec3 d, vec3 to, vec2 size, float soft) {
  float k = dot(d, to);
  if (k <= 0.) return 0.;
  vec3 side = normalize(cross(to, vec3(.12, 1., .07)));
  vec3 up = cross(side, to);
  return box(vec2(dot(d, side), dot(d, up)) / k, size, soft);
}

#ifdef ROUGH
// Ruído de valores: os sorteios vêm prontos (noise.ts). Sorteados aqui, o navegador levava
// segundos para compilar a casca. Cada ponto traz os quatro cantos de uma face da célula.
uniform highp sampler3D uNoise;
float noise(vec3 p) {
  vec3 i = floor(p), f = p - i;
  f = f * f * (3. - 2. * f);
  ivec3 at = ivec3(i);
  vec4 low = texelFetch(uNoise, at & 31, 0);
  vec4 high = texelFetch(uNoise, (at + ivec3(0, 0, 1)) & 31, 0);
  vec4 q = mix(low, high, f.z);
  return mix(mix(q.x, q.y, f.x), mix(q.z, q.w, f.x), f.y);
}
// Relevo da casca: ondas grandes, lascas e grão. Cada oitava gira, para a malha não aparecer.
const mat3 TILT = mat3(.36, .48, -.8, -.8, .6, 0., .48, .64, .6);
float crust(vec3 p) {
  float h = noise(p * 2.7) * .9;
  p = TILT * p + 3.1;
  h += abs(noise(p * 5.3) - .5) * .55;
  p = TILT * p + 1.7;
  h += noise(p * 12.) * .2;
  return h + noise(TILT * p * 31.) * .07;
}
#endif

float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }

// O estúdio em volta: luz principal (o ponteiro), réguas, contraluz e uma malha de pontos
// pequenos e fortes, que é o que vira faísca. Quase tudo é escuro: contraste é brilho.
vec3 studio(vec3 d, float inner) {
  vec3 key = normalize(uLight - uCenter);
  vec3 light = mix(vec3(.2, .19, .2), vec3(.006), uNight) * smoothstep(-.7, 1., d.y);
  // Janela de quatro vidros.
  vec3 side = normalize(cross(key, vec3(.12, 1., .07)));
  vec3 up = cross(side, key);
  float k = dot(d, key);
  if (k > 0.) {
    vec2 q = abs(vec2(dot(d, side), dot(d, up)) / k);
    float pane = smoothstep(.012, .02, q.x) * smoothstep(.012, .02, q.y);
    // Refletida por fora ela esmaece nas bordas: numa faceta grande, vidro liso vira chapa cinza.
    float fall = mix(.07 + .93 * exp(-dot(q, q) * 55.), 1., inner);
    light += vec3(1., .97, .94) * 8. * fall * pane * smoothstep(.27, .25, q.x) * smoothstep(.2, .18, q.y);
  }
  float power = mix(1.6, 3.4, uNight);
  light += vec3(1., .93, .96) * power * panel(d, normalize(vec3(-.95, .3, .2)), vec2(.06, 1.2), .012);
  light += vec3(.93, .95, 1.) * power * panel(d, normalize(vec3(.92, -.2, .3)), vec2(.045, 1.), .012);
  light += vec3(1., .9, .92) * power * panel(d, normalize(vec3(.15, .9, .35)), vec2(.9, .05), .012);
  light += vec3(1., .85, .9) * power * .7 * panel(d, normalize(vec3(-.2, -.95, .3)), vec2(1., .05), .012);
  vec2 cell = vec2(atan(d.x, d.z) * 6.4, asin(clamp(d.y, -1., 1.)) * 7.7);
  float lamp = smoothstep(.1, .05, length(fract(cell) - .5)) * step(.5, hash(floor(cell)));
  // Só acendem dentro da pedra: refletidos na mesa viram bolinhas.
  light += vec3(1., .96, .92) * lamp * inner * mix(9., 20., uNight);
  return light;
}

// O que um raio que sai da pedra encontra: a página atrás dela ou o estúdio.
vec3 world(vec3 o, vec3 d) {
  if (d.z > -.03) return studio(d, 1.);
  float t = (-uBack - o.z) / d.z;
  vec3 p = o + d * t;
  vec2 s = p.xy * uEye / (uEye + uBack) / uView;
  vec2 past = max(abs(s) - 1., 0.);
  float off = clamp(max(past.x, past.y) * 1.4, 0., 1.);
  vec3 page = pow(texture(uPage, clamp(s * .5 + .5, 0., 1.)).rgb, vec3(2.2));
  // Longe da luz a página escurece: dá contraste entre as facetas.
  float fall = 1. / (1. + .1 * dot(p.xy - uLight.xy, p.xy - uLight.xy));
  vec3 lit = page * mix(.16, 1., fall * fall);
  return mix(lit, uGround * .22 + studio(vec3(d.xy, -d.z), 1.) * .3, off);
}

void main() {
  vec2 screen = (vUv * 2. - 1. + uJitter) * uView;
  vec3 eye = vec3(0., 0., uEye);
  vec3 rd = normalize(vec3(screen, 0.) - eye);
  mat3 back = transpose(uTurn);
  vec3 o = back * (eye - uCenter) / uSize;
  vec3 d = back * rd;
  float t; vec3 n;
  if (!enter(o, d, t, n)) { color = vec4(0.); return; }
  o += d * t;
  vec3 sum = vec3(0.), through = vec3(1.);
#ifdef ROUGH
  if (face >= uPolished) {
    // Casca: pedra opaca e fria, com o vermelho só nas veias.
    float h0 = crust(o);
    vec2 e = vec2(.012, 0.);
    vec3 slope = vec3(crust(o + e.xyy), crust(o + e.yxy), crust(o + e.yyx)) - h0;
    n = normalize(n - (slope - n * dot(slope, n)) / e.x * .2);
    vec3 up = uTurn * n;
    vec3 to = normalize(uLight - (uTurn * o * uSize + uCenter));
    // Veios finos e tortos, e aqui e ali uma lasca que deixa o cristal à mostra.
    vec3 q = TILT * o * 1.9 + noise(o * 4.6) * .55;
    float line = 1. - smoothstep(.012, .05, abs(noise(q) - .5));
    float bare = smoothstep(.69, .715, noise(o * 2.3 + 7.) + (h0 - .8) * .12);
    float vein = max(line * smoothstep(.35, .6, noise(o * 1.7 + 3.)), bare);
    vec3 skin = mix(vec3(.082, .06, .068) * (.25 + .95 * h0), vec3(.42, .006, .05), vein);
    float lit = max(dot(up, to), 0.);
    vec3 half_ = normalize(to - rd);
    sum = skin * (lit * 2.3 + .3 + .35 * max(up.y, 0.))
      + vec3(1., .85, .88) * pow(max(dot(up, half_), 0.), 34.) * (.05 + .5 * vein)
      + vec3(1., .5, .6) * pow(1. - max(dot(up, -rd), 0.), 3.) * mix(.03, .3, uNight);
    // Pelas veias ainda se vê um pouco para dentro.
    through = vec3(.5, .3, .34) * vein * .7;
  }
#endif

  float c = max(-dot(d, n), .02);
  float c0 = c;
  float ct = sqrt(1. - (1. - c * c) / (IOR * IOR));
  float f = fresnel(c, ct, IOR);
#ifdef ROUGH
  if (face < uPolished)
#endif
  {
    // Em página rubi o reflexo puxa para o rosa: branco puro ali parece cinza.
    sum = f * studio(uTurn * reflect(d, n), 0.) * mix(vec3(1.), vec3(.95, .34, .5), uDeep);
    through = vec3(1. - f);
  }
  d = refract(d, n, 1. / IOR);

  for (int i = 0; i < uBounces; i++) {
    vec3 m; float edge;
    float run = leave(o, d, m, edge);
    o += d * run;
    through *= exp(-(uAbsorb + vec3(1.15, 2., 1.6) * uDeep) * run);
    // Fluorescência: o rubi de verdade acende em vermelho por dentro.
    sum += through * vec3(.1, .0, .018) * run * (1. - .6 * uDeep);
#ifdef ROUGH
    // A casca não deixa sair nem devolve: espalha a luz que chega nela por fora.
    if (face >= uPolished) {
      float lit = max(dot(uTurn * m, normalize(uLight - uCenter)), 0.);
      sum += through * vec3(.62, .035, .13) * (.22 + .9 * lit) * (.6 + .8 * noise(o * 5.));
      through *= 0.;
      break;
    }
#endif
    // Aresta polida: um fio de luz onde duas facetas se encontram.
    float line = smoothstep(.007, .001, edge) * exp(-float(i) * .7) * smoothstep(0., .25, run);
    c = dot(d, m);
    float s2 = IOR * IOR * (1. - c * c);
    float keep = 1.;
    if (s2 < 1.) {
      keep = fresnel(sqrt(1. - s2), c, IOR);
      vec3 at = uTurn * o * uSize + uCenter;
      vec3 r = refract(d, -m, IOR - uFire);
      vec3 g = refract(d, -m, IOR);
      vec3 b = refract(d, -m, IOR + uFire);
      if (dot(b, b) < .5) b = g;
      sum += through * (1. - keep) * vec3(
        world(at, uTurn * r).r, world(at, uTurn * g).g, world(at, uTurn * b).b);
    }
    sum += through * line * (i == 0 ? .2 : .06) * (1. + 2. * uDeep);
    through *= keep;
    if (max(through.r, through.b) < .012) break;
    d = reflect(d, m);
    o -= m * 1e-4;
  }
  sum += through * mix(vec3(.1), vec3(.03), uNight);
  // Contraluz no contorno: separa a pedra escura do fundo da mesma cor.
  sum += vec3(1., .32, .5) * pow(1. - c0, 3.) * uDeep * .9;
  color = vec4(sum, 1.);
}`;
export const GEM_FS = gem(false);
export const ROCK_FS = gem(true);

// Sombra da pedra na página, em meia resolução (canal alfa).
export const SHADE_FS = `${HEAD}
${CAMERA}
${TRACE}
in vec2 vUv;
out vec4 color;
void main() {
  vec3 p = vec3((vUv * 2. - 1.) * uView * (uEye + uBack) / uEye, -uBack);
  mat3 back = transpose(uTurn);
  vec3 o = back * (p - uCenter) / uSize;
  vec3 d = back * normalize(uLight - p);
  float near = -1e9, far = 1e9;
  for (int i = 0; i < uCount; i++) {
    vec4 q = uPlanes[i];
    float k = dot(q.xyz, d);
    float h = (q.w - dot(q.xyz, o)) / k;
    if (k < 0.) near = max(near, h); else far = min(far, h);
  }
  // A luz tem tamanho: quem raspa na borda da pedra pega meia-sombra.
  color = vec4(0., 0., 0., smoothstep(-.22, .5, far - near));
}`;

// Cáusticas: cada vértice é um feixe fino que entra na pedra, anda por dentro dela e cai na
// página. Dois raios vizinhos refazem o mesmo caminho e dizem a forma da mancha: quanto
// menor ela fica, mais forte brilha.
export const PHOTON_VS = `${HEAD}
${CAMERA}
${TRACE}
uniform float uFire;
uniform float uSpread;  // raio do feixe, em pedras
uniform vec2 uShift;     // lugar do feixe na sua célula: muda a cada quadro e alisa as bordas
uniform float uSide;    // feixes por lado da malha
uniform vec2 uPixels;   // tamanho do alvo
flat out vec4 vShape;   // da mancha para a malha (inversa)
flat out vec3 vLight;
out float vSize;

// Atravessa um plano já conhecido.
void cross_(inout vec3 o, inout vec3 d, vec4 p, float eta, bool bend) {
  o += d * ((p.w - dot(p.xyz, o)) / dot(p.xyz, d));
  vec3 n = dot(d, p.xyz) < 0. ? p.xyz : -p.xyz;
  d = bend ? refract(d, n, eta) : reflect(d, n);
}

vec2 land(vec3 o, vec3 d, out float ok) {
  vec3 p = uTurn * o * uSize + uCenter;
  vec3 w = uTurn * d;
  ok = step(w.z, -.06);
  p += w * ((-uBack - p.z) / min(w.z, -.06));
  return p.xy * uEye / (uEye + uBack) / uView * .5 * uPixels;
}

void main() {
  gl_Position = vec4(2., 2., 2., 1.);
  gl_PointSize = 1.;
  vShape = vec4(0.); vLight = vec3(0.); vSize = 1.;
  int cells = int(uSide);
  int cell = gl_VertexID / 9;
  // Cada feixe tem uma cor e sai numa batida certa; a força dele é a chance de isso ocorrer.
  int tint = gl_VertexID % 3;
  int hit = (gl_VertexID / 3) % 3;
  float ior = 1.77 + (float(tint) - 1.) * uFire;
  vec2 at = ((vec2(float(cell % cells), float(cell / cells)) + uShift) / uSide * 2. - 1.) * uSpread;
  float step_ = 2. * uSpread / uSide;

  vec3 beam = normalize(uCenter - uLight);
  vec3 side = normalize(cross(beam, vec3(.03, 1., .02)));
  vec3 up = cross(side, beam);
  mat3 back = transpose(uTurn);
  vec3 from = back * (uLight - uCenter) / uSize;
  vec3 aim = uCenter - uLight + (side * at.x + up * at.y) * uSize;
  vec3 d = back * normalize(aim);
  vec3 dx = back * normalize(aim + side * step_ * uSize);
  vec3 dy = back * normalize(aim + up * step_ * uSize);
  vec3 o = from, ox = from, oy = from;

  float t; vec3 n;
  // Pela casca a luz não passa em feixe: as manchas nascem com as facetas.
  if (!enter(o, d, t, n) || face >= uPolished) return;
  vec4 plane = vec4(n, dot(n, o + d * t));
  float c = -dot(d, n);
  float power = 1. - fresnel(c, sqrt(1. - (1. - c * c) / (ior * ior)), ior);
  cross_(o, d, plane, 1. / ior, true);
  cross_(ox, dx, plane, 1. / ior, true);
  cross_(oy, dy, plane, 1. / ior, true);
  float path = 0.;
  for (int i = 0; i <= hit; i++) {
    vec3 m; float edge;
    float run = leave(o, d, m, edge);
    if (face >= uPolished) return;
    path += run;
    plane = vec4(m, dot(m, o + d * run));
    c = dot(d, m);
    float s2 = ior * ior * (1. - c * c);
    float keep = s2 < 1. ? fresnel(sqrt(1. - s2), c, ior) : 1.;
    bool last = i == hit;
    if (last && s2 >= .995) return;
    power *= last ? 1. - keep : keep;
    if (power < .004) return;
    cross_(o, d, plane, ior, last);
    cross_(ox, dx, plane, ior, last);
    cross_(oy, dy, plane, ior, last);
    if (last && (dot(dx, dx) < .5 || dot(dy, dy) < .5)) return;
  }
  float a, b, e;
  vec2 p = land(o, d, a);
  vec2 jx = land(ox, dx, b) - p;
  vec2 jy = land(oy, dy, e) - p;
  if (a * b * e < .5) return;
  // Nunca menor que um ponto do alvo: senão a mancha some entre dois.
  float area = abs(jx.x * jy.y - jx.y * jy.x);
  float grow = max(1., sqrt(2.2 / max(area, 1e-4)));
  jx *= min(grow, 40.); jy *= min(grow, 40.);
  float det = jx.x * jy.y - jx.y * jy.x;
  vec2 reach = abs(jx) + abs(jy);
  float size = max(reach.x, reach.y) * 1.08 + 1.;
  if (abs(det) < 1e-3 || size > 220.) return;
  if (any(greaterThan(abs(p), uPixels * .5 + size))) return;
  gl_Position = vec4(p / uPixels * 2., 0., 1.);
  gl_PointSize = size;
  vSize = size;
  vShape = vec4(jy.y, -jx.y, -jy.x, jx.x) / det;
  // Área que o feixe cobriria na página sem a pedra no caminho.
  vec2 far = aim.xy / -aim.z;
  float open = pow(step_ * uSize / length(aim) * (uLight.z + uBack) * uEye / (uEye + uBack) * .5 * uPixels.y, 2.);
  float force = min(open / max(abs(det), 1e-3), 14.);
  // Já sai com a cor do rubi, do alaranjado ao magenta: é a franja da dispersão.
  vec3 only = tint == 0 ? vec3(1., .2, .05) : tint == 1 ? vec3(1., .02, .13) : vec3(.85, .02, .45);
  vLight = only * exp(-path * .28) * power * force;
}`;

export const PHOTON_FS = `${HEAD}
flat in vec4 vShape;
flat in vec3 vLight;
in float vSize;
out vec4 color;
void main() {
  vec2 p = (gl_PointCoord - .5) * vSize;
  p.y = -p.y;
  vec2 q = abs(mat2(vShape.xy, vShape.zw) * p);
  if (max(q.x, q.y) > .53) discard;
  color = vec4(vLight, 0.);
}`;

// Reduz e borra pelo caminho (13 toques), guardando só o que passa do branco na primeira vez.
export const DOWN_FS = `${HEAD}
uniform sampler2D uFrom;
uniform float uCut;
in vec2 vUv;
out vec4 color;
void main() {
  vec2 e = 1. / vec2(textureSize(uFrom, 0));
  vec4 a = texture(uFrom, vUv) * 4.;
  a += texture(uFrom, vUv + e * vec2(-1., -1.)) + texture(uFrom, vUv + e * vec2(1., -1.));
  a += texture(uFrom, vUv + e * vec2(-1., 1.)) + texture(uFrom, vUv + e * vec2(1., 1.));
  a /= 8.;
  a = min(a, vec4(24.));
  float top = max(a.r, max(a.g, a.b));
  a *= uCut > 0. ? max(top - uCut, 0.) / max(top, 1e-4) : 1.;
  color = a;
}`;

export const UP_FS = `${HEAD}
uniform sampler2D uFrom;
in vec2 vUv;
out vec4 color;
void main() {
  vec2 e = 1.2 / vec2(textureSize(uFrom, 0));
  vec3 a = texture(uFrom, vUv).rgb * 4.;
  a += (texture(uFrom, vUv + e * vec2(-1., 0.)).rgb + texture(uFrom, vUv + e * vec2(1., 0.)).rgb
    + texture(uFrom, vUv + e * vec2(0., -1.)).rgb + texture(uFrom, vUv + e * vec2(0., 1.)).rgb) * 2.;
  a += texture(uFrom, vUv + e * vec2(-1., -1.)).rgb + texture(uFrom, vUv + e * vec2(1., -1.)).rgb
    + texture(uFrom, vUv + e * vec2(-1., 1.)).rgb + texture(uFrom, vUv + e * vec2(1., 1.)).rgb;
  color = vec4(a / 16., 1.);
}`;

// Junta tudo por cima da página (alfa pré-multiplicado): sombra tira luz, cáustica e brilho
// somam, a pedra cobre.
export const FINISH_FS = `${HEAD}
uniform sampler2D uGem;
uniform sampler2D uShade;
uniform sampler2D uBloom;
uniform float uDay;     // 1 em página clara: a luz vermelha tinge o branco, que não clareia
uniform vec3 uPaper;    // quanto a página devolve de luz (preto puro não mostraria nada)
uniform float uShadow;
uniform float uCaustic;
uniform float uGlow;
uniform float uFade;
// O boneco, já pintado: a cor, a profundidade e a sombra dele no chão. Ele só existe entre
// as duas alturas de uClip (o palco da história) e acima do capítulo de baixo.
uniform sampler2D uBody;
uniform highp sampler2D uDeep;
uniform sampler2D uFloor;
uniform vec2 uClip;
// O topo do capítulo de baixo, em ângulo como o clip-path de .chapter-ground: a altura do
// meio dele e quanto as pontas descem.
uniform vec2 uEdge;
uniform float uAway;     // distância do olho ao meio da pedra
in vec2 vUv;
out vec4 color;

vec3 film(vec3 x) {
  x *= 1.05;
  return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.);
}
void main() {
  vec4 gem = texture(uGem, vUv) * uFade;
  float corner = clamp(min(vUv.x, 1. - vUv.x) / .16, 0., 1.);
  float over = vUv.y - (uEdge.x - uEdge.y * (1. - corner));
  float stage = step(uClip.x, vUv.y) * step(vUv.y, uClip.y) *
    clamp(over / fwidth(vUv.y) + .5, 0., 1.);
  vec4 body = texture(uBody, vUv) * stage;
  // A sombra do chão sai granulada, das poucas amostras: aqui ela é alisada.
  float under = 0.;
  vec2 grain = 2.6 / vec2(textureSize(uFloor, 0));
  for (int i = 0; i < 9; i++) {
    under += texture(uFloor, vUv + grain * vec2(i % 3 - 1, i / 3 - 1)).r;
  }
  under *= stage / 9.;
  vec4 shade = texture(uShade, vUv);
  vec3 glow = texture(uBloom, vUv).rgb * uGlow;
  vec3 light = shade.rgb * uCaustic * uPaper;
  vec3 floor_ = pow(1. - exp(-light), vec3(1. / 2.2));
  float dim = shade.a * uShadow;
  float peak = max(light.r, max(light.g, light.b));
  float stain = (1. - exp(-peak * .8)) * .62 * uDay;
  vec3 tint = mix(vec3(1.), light / max(peak, 1e-4), .8);
  floor_ = floor_ * mix(1., dim, uDay) + tint * stain;
  vec3 stone = pow(film(gem.rgb / max(gem.a, 1e-4)), vec3(1. / 2.2));
  vec3 halo = pow(1. - exp(-glow), vec3(1. / 2.2)) * .9;
  // A sombra do rubi é avermelhada: parte da luz passa por ele.
  floor_ += vec3(.55, .01, .14) * dim * .55 * uPaper;
  vec4 page = vec4(floor_, 1. - (1. - dim) * (1. - stain)) * uFade;
  page = vec4(page.rgb * (1. - under), 1. - (1. - page.a) * (1. - under));
  page = body + page * (1. - body.a);
  // Do que está mais perto do olho que o meio da pedra, ela fica atrás.
  float away = 36. / (11. - 7. * (texture(uDeep, vUv).r * 2. - 1.));
  float solid = gem.a * (1. - body.a * step(away, uAway));
  color = vec4(mix(page.rgb, stone, solid) + halo * uFade * (1. - .6 * gem.a), max(page.a, solid));
}`;

// O contorno de uma palavra gigante, só onde a pedra a cobre: dá para ler através dela.
export const LINE_VS = `${HEAD}
uniform vec4 uBox;      // canto de baixo e tamanho, em coordenadas de recorte
out vec2 vWord;
void main() {
  vWord = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  gl_Position = vec4(uBox.xy + vWord * uBox.zw, 0., 1.);
}`;

export const LINE_FS = `${HEAD}
uniform sampler2D uWord;
uniform sampler2D uGem;
uniform sampler2D uBody;
uniform float uFade;
in vec2 vWord;
out vec4 color;
void main() {
  vec2 at = gl_FragCoord.xy / vec2(textureSize(uGem, 0));
  // Atrás do boneco não há palavra para contornar.
  float over = texture(uGem, at).a * (1. - texture(uBody, at).a);
  color = vec4(texture(uWord, vWord).r * over * uFade);
}`;
