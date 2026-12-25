import type { Bone, Clip } from "./load";

// Dos movimentos gravados para onde cada osso vai. Tudo na escala do boneco: ele tem 1 de
// altura, os pés em y = 0 e olha para z positivo.

export type Vec3 = readonly [x: number, y: number, z: number];
export type Quat = readonly [x: number, y: number, z: number, w: number];

export const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [
  a[0] + b[0] * k,
  a[1] + b[1] * k,
  a[2] + b[2] * k,
];

// Rotação de cada osso em relação ao pai e o lugar do quadril.
export interface Pose {
  turns: Float32Array;
  hip: [number, number, number];
}

const STEP = 1 / 32767;
const STROLL = 1 / 16384;

export function newPose(bones: readonly Bone[]): Pose {
  return { turns: new Float32Array(bones.length * 4), hip: [0, 0, 0] };
}

// Lê um movimento num instante (em segundos). Fora do trecho, fica na ponta.
export function sample(
  bones: readonly Bone[],
  clip: Clip,
  seconds: number,
  into: Pose,
): Pose {
  bones.forEach((bone, i) => into.turns.set(bone.turn, i * 4));
  const at =
    Math.max(0, Math.min(1, seconds / clip.seconds)) * (clip.frames - 1);
  const a = Math.min(Math.floor(at), clip.frames - 2);
  const k = at - a;
  clip.moving.forEach((bone, line) => {
    const turns = clip.turns[line]!;
    let size = 0;
    for (let n = 0; n < 4; n += 1) {
      const from = turns[a * 4 + n]! * STEP;
      const value = from + (turns[a * 4 + 4 + n]! * STEP - from) * k;
      into.turns[bone * 4 + n] = value;
      size += value * value;
    }
    size = Math.sqrt(size) || 1;
    for (let n = 0; n < 4; n += 1) into.turns[bone * 4 + n]! /= size;
  });
  for (let n = 0; n < 3; n += 1) {
    const from = clip.stroll[a * 3 + n]! * STROLL;
    into.hip[n] = from + (clip.stroll[a * 3 + 3 + n]! * STROLL - from) * k;
  }
  return into;
}

// Leva `pose` em direção a `other`, `k` do caminho; com `only`, só estes ossos.
export function blend(
  pose: Pose,
  other: Pose,
  k: number,
  only?: ReadonlySet<number>,
): Pose {
  if (k <= 0) return pose;
  const { turns } = pose;
  for (let i = 0; i < turns.length; i += 4) {
    if (only && !only.has(i / 4)) continue;
    let dot = 0;
    for (let n = 0; n < 4; n += 1) dot += turns[i + n]! * other.turns[i + n]!;
    const side = dot < 0 ? -k : k;
    let size = 0;
    for (let n = 0; n < 4; n += 1) {
      const value = turns[i + n]! * (1 - k) + other.turns[i + n]! * side;
      turns[i + n] = value;
      size += value * value;
    }
    size = Math.sqrt(size) || 1;
    for (let n = 0; n < 4; n += 1) turns[i + n]! /= size;
  }
  if (only) return pose;
  for (let n = 0; n < 3; n += 1) {
    pose.hip[n]! += (other.hip[n]! - pose.hip[n]!) * k;
  }
  return pose;
}

export const times = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];

// Giro em volta de um eixo do mundo, em radianos.
export const around = (axis: Vec3, angle: number): Quat => {
  const s = Math.sin(angle / 2);
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];
};

export function turn(q: Quat, v: Vec3): Vec3 {
  const [x, y, z, w] = q;
  const tx = 2 * (y * v[2] - z * v[1]);
  const ty = 2 * (z * v[0] - x * v[2]);
  const tz = 2 * (x * v[1] - y * v[0]);
  return [
    v[0] + w * tx + y * tz - z * ty,
    v[1] + w * ty + z * tx - x * tz,
    v[2] + w * tz + x * ty - y * tx,
  ];
}

// Do caminho curto entre dois giros.
export function between(a: Quat, b: Quat, k: number): Quat {
  const near = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0;
  const at = (n: 0 | 1 | 2 | 3) => a[n] * (1 - k) + (near ? -b[n] : b[n]) * k;
  const all: Quat = [at(0), at(1), at(2), at(3)];
  const size = Math.hypot(...all) || 1;
  return [all[0] / size, all[1] / size, all[2] / size, all[3] / size];
}

// O giro que põe y em `up` e z o mais perto possível de `front`.
export function facing(up: Vec3, front: Vec3): Quat {
  const unit = (v: Vec3): Vec3 => {
    const n = Math.hypot(...v) || 1;
    return [v[0] / n, v[1] / n, v[2] / n];
  };
  const cross = (a: Vec3, b: Vec3): Vec3 => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const y = unit(up);
  const x = unit(cross(y, front));
  const z = cross(x, y);
  // Matriz de colunas x, y, z para quatérnio, pela maior das quatro contas.
  const sum = x[0] + y[1] + z[2];
  if (sum > 0) {
    const s = Math.sqrt(sum + 1) * 2;
    return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4];
  }
  if (x[0] > y[1] && x[0] > z[2]) {
    const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2;
    return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s];
  }
  if (y[1] > z[2]) {
    const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2;
    return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s];
  }
  const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2;
  return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s];
}

// Três linhas de matriz (rotação e lugar), como o shader as lê.
export function rows(
  [x, y, z, w]: Quat,
  at: Vec3,
  into: Float32Array,
  slot: number,
) {
  into.set(
    [
      1 - 2 * (y * y + z * z),
      2 * (x * y - w * z),
      2 * (x * z + w * y),
      at[0],
      2 * (x * y + w * z),
      1 - 2 * (x * x + z * z),
      2 * (y * z - w * x),
      at[1],
      2 * (x * z - w * y),
      2 * (y * z + w * x),
      1 - 2 * (x * x + y * y),
      at[2],
    ],
    slot * 12,
  );
}

export interface Joint {
  turn: Quat;
  at: Vec3;
}

// Giros a mais, no espaço do mundo, depois da pose: a cabeça que segue o ponteiro.
export type Extra = ReadonlyMap<number, Quat>;

// Soma a pose do pai à do filho e grava, por osso, a matriz que move a malha. `root` é
// para onde o corpo vira e onde ele está.
export function solve(
  bones: readonly Bone[],
  pose: Pose,
  hip: number,
  root: Joint,
  extra: Extra,
  into: Float32Array,
): Joint[] {
  const world: Joint[] = [];
  const spare = new Float32Array(12);
  bones.forEach((bone, i) => {
    const own = pose.turns.subarray(i * 4, i * 4 + 4) as unknown as Quat;
    const move = (i === hip ? pose.hip : bone.move) as Vec3;
    const parent = world[bone.parent] ?? root;
    let facing = times(parent.turn, own);
    const more = extra.get(i);
    if (more) facing = times(more, facing);
    const [x, y, z] = turn(parent.turn, move);
    const at = add(parent.at, [x, y, z]);
    world.push({ turn: facing, at });
    rows(facing, at, spare, 0);
    const { inverse } = bone;
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 4; c += 1) {
        into[i * 12 + r * 4 + c] =
          spare[r * 4]! * inverse[c]! +
          spare[r * 4 + 1]! * inverse[4 + c]! +
          spare[r * 4 + 2]! * inverse[8 + c]! +
          (c === 3 ? spare[r * 4 + 3]! : 0);
      }
    }
  });
  return world;
}
