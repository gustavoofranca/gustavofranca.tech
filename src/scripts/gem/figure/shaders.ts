import { KIND } from "./props";

// GLSL do boneco e dos objetos dele. Dividem com o rubi a câmera, a luz do ponteiro e a
// página.

const HEAD = `#version 300 es
precision highp float;
precision highp int;
`;

const PLACE = `
uniform highp sampler2D uBones;  // três linhas de matriz por osso
uniform vec4 uFrom;              // canto e tamanho da caixa das posições
uniform vec4 uPlace;             // onde fica o chão dele (x, y, z) e a altura do boneco
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec2 aNormal;
layout(location = 2) in vec2 aUv;
layout(location = 3) in uvec4 aJoints;
layout(location = 4) in vec4 aWeights;
layout(location = 5) in vec4 aTint;     // cor da peça e o tipo dela (0 = o boneco)

mat3x4 bone(uint i) {
  int y = int(i);
  return mat3x4(
    texelFetch(uBones, ivec2(0, y), 0),
    texelFetch(uBones, ivec2(1, y), 0),
    texelFetch(uBones, ivec2(2, y), 0));
}
mat3x4 posed() {
  mat3x4 m = bone(aJoints.x) * aWeights.x;
  if (aWeights.y > 0.) m += bone(aJoints.y) * aWeights.y;
  if (aWeights.z > 0.) m += bone(aJoints.z) * aWeights.z;
  if (aWeights.w > 0.) m += bone(aJoints.w) * aWeights.w;
  return m;
}
vec3 rest() { return aPosition * uFrom.w + uFrom.xyz; }
`;

export const FIGURE_VS = `${HEAD}
${PLACE}
uniform vec2 uView;
uniform float uEye;
out vec3 vAt;
out vec3 vNormal;
out vec2 vUv;
flat out vec4 vTint;

vec3 open(vec2 e) {
  vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y));
  float t = max(-n.z, 0.);
  n.xy += mix(vec2(t), vec2(-t), step(0., n.xy));
  return normalize(n);
}

void main() {
  mat3x4 m = posed();
  vNormal = vec4(open(aNormal), 0.) * m;
  vUv = aUv;
  vTint = aTint;
  vAt = (vec4(rest(), 1.) * m) * uPlace.w + uPlace.xyz;
  float w = uEye - vAt.z;
  // Perto 2, longe 9.
  gl_Position = vec4(vAt.x * uEye / uView.x, vAt.y * uEye, (w * 11. - 36.) / 7., w);
}`;

export const SHADOW_VS = `${HEAD}
${PLACE}
uniform mat4 uSun;
void main() {
  vec3 p = vec4(rest(), 1.) * posed();
  gl_Position = uSun * vec4(p * uPlace.w + uPlace.xyz, 1.);
}`;

export const SHADOW_FS = `${HEAD}
void main() {}`;

// Sombra de borda macia: procura o que tapa a luz e abre a borda conforme a distância.
const SHADOW = `
uniform highp sampler2DShadow uDark;
uniform highp sampler2D uDepth;
uniform mat4 uSun;
const vec2 DISK[12] = vec2[12](
  vec2(-.326, -.406), vec2(-.840, -.074), vec2(-.696, .457), vec2(-.203, .621),
  vec2(.962, -.195), vec2(.473, -.480), vec2(.519, .767), vec2(.185, -.893),
  vec2(.507, .064), vec2(.896, .412), vec2(-.322, -.933), vec2(-.792, -.598));

float noise(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }

// Devolve quanto da luz chega (1 = tudo). \`wide\` abre a borda.
float sun(vec3 at, float bias, float wide) {
  vec3 s = (uSun * vec4(at, 1.)).xyz * .5 + .5;
  if (any(greaterThan(abs(s - .5), vec3(.498)))) return 1.;
  float a = noise(gl_FragCoord.xy) * 6.2831;
  mat2 r = mat2(cos(a), sin(a), -sin(a), cos(a));
  float gap = 0., hits = 0.;
  for (int i = 0; i < 6; i++) {
    float d = texture(uDepth, s.xy + r * DISK[i * 2] * .035 * wide).r;
    if (d < s.z - bias) { gap += s.z - d; hits += 1.; }
  }
  if (hits < .5) return 1.;
  float soft = clamp(gap / hits * .22, .0016, .05) * wide;
  float lit = 0.;
  for (int i = 0; i < 12; i++) lit += texture(uDark, vec3(s.xy + r * DISK[i] * soft, s.z - bias));
  return lit / 12.;
}
`;

export const FIGURE_FS = `${HEAD}
${SHADOW}
uniform sampler2D uColor;
uniform sampler2D uRelief;  // relevo em x e y, aspereza em z
uniform sampler2D uLabel;   // o que está escrito na caixa
uniform vec3 uInk;          // e a cor da letra, linear
uniform float uEye;
uniform vec4 uPlace;
uniform vec3 uToSun;        // direção da luz principal
uniform vec3 uGround;       // cor da página em volta, linear
uniform float uNight;
uniform vec4 uRuby;         // onde está a pedra e o raio dela
uniform float uGlow;        // o quanto ela ilumina em volta
in vec3 vAt;
in vec3 vNormal;
in vec2 vUv;
flat in vec4 vTint;
out vec4 color;

vec3 film(vec3 x) {
  x *= 1.05;
  return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.);
}
// Brilho de superfície rugosa (GGX, com a visibilidade simplificada).
float shine(vec3 n, vec3 v, vec3 l, float rough) {
  vec3 h = normalize(v + l);
  float a = rough * rough;
  float nh = max(dot(n, h), 0.);
  float d = nh * nh * (a * a - 1.) + 1.;
  float f = .04 + .96 * pow(1. - max(dot(v, h), 0.), 5.);
  return a * a / (3.1416 * d * d) * f / max(4. * pow(max(dot(l, h), .1), 2.) * (rough + .5), .1);
}

void main() {
  vec3 v = normalize(vec3(0., 0., uEye) - vAt);
  vec3 n = normalize(vNormal);
  int kind = int(vTint.a * 255. + .5);
  vec3 base;
  float rough = .62, spec = 1., skin = 0., sheen = 0.;
  if (kind == 0) {
    base = texture(uColor, vUv).rgb;
    vec3 relief = texture(uRelief, vUv).rgb;
    rough = clamp(relief.b, .3, 1.);
    // O relevo é lido na direção em que a textura corre pela superfície.
    vec3 dp = dFdx(vAt), dq = dFdy(vAt);
    vec2 du = dFdx(vUv), dv = dFdy(vUv);
    vec3 across = cross(dq, n), down = cross(n, dp);
    vec3 t = across * du.x + down * dv.x, b = across * du.y + down * dv.y;
    float size = inversesqrt(max(max(dot(t, t), dot(b, b)), 1e-20));
    vec2 bump = relief.xy * 2. - 1.;
    n = normalize(n + (t * bump.x - b * bump.y) * size * .8);
    skin = smoothstep(.1, .3, base.r) * smoothstep(.06, .2, base.r - base.b);
    rough = mix(rough, .5, skin);
    sheen = (1. - skin) * smoothstep(.7, .95, rough);
  } else {
    base = pow(vTint.rgb, vec3(2.2));
    // Cor forte estouraria para o rosa sob a luz cheia.
    base *= mix(1., .5, smoothstep(.2, .6, base.r - base.g));
    if (kind == ${KIND.label}) base = mix(base, uInk, texture(uLabel, vUv).r);
    if (kind == ${KIND.metal}) { base *= .3; rough = .34; spec = 5.; }
  }
  if (dot(n, v) < 0.) n = normalize(n - v * dot(n, v) * 1.02);

  // A pedra tapa a luz em volta dela: é o que a prende à mão e ao suporte.
  vec3 to = uRuby.xyz - vAt;
  float near = dot(to, to);
  float cover_ = uRuby.w * uRuby.w / max(near, uRuby.w * uRuby.w);
  float ao = 1. - .7 * cover_ * max(dot(n, normalize(to)) * .7 + .3, 0.);
  // Perto do chão chega menos céu.
  float high = (vAt.y - uPlace.y) / uPlace.w;
  ao *= mix(.55, 1., smoothstep(-.02, .22, high));

  float nl = dot(n, uToSun);
  float lit = nl > -.25 ? sun(vAt + n * .008, .0022, 1.) : 1.;
  vec3 wrap = mix(vec3(.1), vec3(.42, .16, .1), skin);
  vec3 key = max((vec3(nl) + wrap) / (1. + wrap), 0.) * mix(vec3(lit), vec3(1.), wrap * .35);
  float warm = mix(1.65, 2.1, uNight);
  vec3 sky = mix(vec3(.9, .92, .96), vec3(.2, .21, .26), uNight);
  vec3 low = mix(uGround * .55, uGround * .4 + vec3(.06, .042, .054), uNight);
  vec3 fill = mix(low, sky, n.y * .5 + .5) * ao;
  vec3 sum = base * (fill + vec3(1., .965, .92) * warm * key * mix(.6, 1., ao));
  sum += vec3(1., .97, .94) * warm * spec * shine(n, v, uToSun, rough) * max(nl, 0.) * lit;

  // Contraluz dos dois lados: recorta o moletom preto do fundo preto.
  float edge = 1. - max(dot(n, v), 0.);
  float left = max(dot(n, normalize(vec3(-.86, .32, -.4))), 0.);
  float right = max(dot(n, normalize(vec3(.88, .2, -.42))), 0.);
  float rim = pow(edge, 2.2) * mix(.3, 1.6, uNight);
  sum += (vec3(.86, .92, 1.) * left + vec3(1., .42, .56) * right) * rim * (base * .7 + .16);
  sum += sheen * (base + .01) * pow(edge, 3.) * fill * 2.2;

  // O rubi ilumina quem está perto dele.
  float far = near / (uPlace.w * uPlace.w);
  float glow = uGlow / (far * 14. + .3) * max((dot(n, normalize(to)) + .3) / 1.3, 0.);
  sum += (base + .025) * vec3(1., .045, .17) * glow;

  color = vec4(pow(film(sum), vec3(1. / 2.2)), 1.);
}`;

// Sombra no chão e na parede atrás dele, que se encontram numa curva, como num estúdio.
export const FLOOR_FS = `${HEAD}
${SHADOW}
uniform vec2 uView;
uniform float uEye;
uniform float uBack;
uniform vec4 uPlace;
uniform vec4 uFeet[4];   // o que encosta no chão: centro, meia largura e meia profundidade
in vec2 vUv;
out vec4 color;
void main() {
  vec3 ray = vec3((vUv * 2. - 1.) * uView, -uEye);
  float wall = (uEye + uBack) / uEye;
  float floor_ = ray.y < 0. ? uPlace.y / ray.y : 1e3;
  float t = min(wall, floor_);
  vec3 at = vec3(0., 0., uEye) + ray * t;
  float shade = 1. - sun(at, .004, 1.7);
  // Longe do pé a sombra se desfaz.
  float high = (at.y - uPlace.y) / uPlace.w;
  shade *= mix(1., .25, smoothstep(0., .5, high));
  float touch = 0.;
  if (floor_ <= wall) {
    for (int i = 0; i < 4; i++) {
      vec4 f = uFeet[i];
      vec2 q = (at.xz - f.xy) / max(f.zw, 1e-3);
      touch = max(touch, f.z > 0. ? exp(-dot(q, q) * 1.15) : 0.);
    }
  }
  color = vec4(1. - (1. - shade * .5) * (1. - touch * .5));
}`;

// Lascas que voam a cada batida: triângulos soltos, calculados só pelo número deles.
export const CHIP_VS = `${HEAD}
uniform vec2 uView;
uniform float uEye;
uniform vec3 uFrom;
uniform float uScale;
uniform float uCut;      // batidas dadas até aqui, com a fração da próxima
uniform float uFloor;
flat out float vShade;
float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
void main() {
  int chip = gl_VertexID / 3, corner = gl_VertexID % 3;
  float id = float(chip);
  float strike = floor(id / 14.);
  float age = (uCut - strike) * 1.35;
  vec3 r = vec3(hash(id), hash(id + 7.3), hash(id + 13.7));
  float size = uScale * mix(.006, .021, r.z * r.z) * smoothstep(0., .04, age);
  vec3 speed = vec3((r.x - .5) * 1.5, .45 + r.y * .85, .1 + r.z * .8);
  vec3 p = uFrom + uScale * (speed * age * .62 - vec3(0., 1.5, 0.) * age * age * .62);
  p.y = max(p.y, uFloor + .004);
  float a = id * 2.4 + float(corner) * 2.094 + age * 9. * (r.x - .5);
  float b = id * 1.7 + age * 7. * (r.y - .5);
  vec3 q = vec3(cos(a), sin(a) * cos(b), sin(a) * sin(b)) * (corner == 0 ? 1.6 : .8);
  vec3 n = vec3(0., -sin(b), cos(b));
  vShade = abs(dot(n, normalize(vec3(-.4, .7, .6))));
  p += q * size * smoothstep(1.35, 1.1, age);
  if (age <= 0. || age > 1.35) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float w = uEye - p.z;
  gl_Position = vec4(p.x * uEye / uView.x, p.y * uEye, (w * 11. - 36.) / 7., w);
}`;

export const CHIP_FS = `${HEAD}
flat in float vShade;
out vec4 color;
void main() {
  color = vec4(mix(vec3(.52, .015, .17), vec3(1., .5, .66), pow(vShade, 2.)), 1.);
}`;
