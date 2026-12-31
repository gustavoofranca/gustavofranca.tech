import type { Vec3 } from "./rig";

// Os objetos da história, feitos de placas com as quinas cortadas (a marca do site): a
// caixa com quatro abas, os dois suportes e o martelo. Medidas na escala do boneco.

// Cada parte móvel é um osso a mais, depois dos do boneco.
export const PARTS = [
  "box",
  "flapFront",
  "flapBack",
  "flapLeft",
  "flapRight",
  "standA",
  "standB",
  "hammer",
] as const;
export type Part = (typeof PARTS)[number];

// O que cada superfície é, para o shader saber como a luz bate.
export const KIND = { matte: 1, label: 2, metal: 3 } as const;

export const BOX = { width: 0.168, height: 0.118, depth: 0.134 };
export const STAND = { height: 0.43 };
const WALL = 0.005;

type Rgb8 = readonly [number, number, number];
export interface PropColors {
  box: Rgb8;
  lining: Rgb8;
  stand: Rgb8;
  handle: Rgb8;
  metal: Rgb8;
}

export interface PropMesh {
  count: number;
  position: Float32Array<ArrayBuffer>;
  normal: Int8Array<ArrayBuffer>;
  uv: Uint16Array<ArrayBuffer>;
  joints: Uint8Array<ArrayBuffer>;
  weights: Uint8Array<ArrayBuffer>;
  tint: Uint8Array<ArrayBuffer>;
}

type Flat = readonly [x: number, z: number];
interface Look {
  part: Part;
  color: Rgb8;
  kind?: number;
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

// Normal em duas contas (octaedro), como na malha do boneco.
function folded([x, y, z]: Vec3): [number, number] {
  const sum = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  const [a, b] = [x / sum, y / sum];
  const [u, v] =
    z >= 0
      ? [a, b]
      : [
          (1 - Math.abs(b)) * (a < 0 ? -1 : 1),
          (1 - Math.abs(a)) * (b < 0 ? -1 : 1),
        ];
  return [Math.round(u * 127), Math.round(v * 127)];
}

export function buildProps(firstBone: number, colors: PropColors): PropMesh {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const joints: number[] = [];
  const tint: number[] = [];

  function face(
    corners: readonly Vec3[],
    look: Look,
    uvs?: readonly (readonly [number, number])[],
  ) {
    const [a, b, c] = corners as [Vec3, Vec3, Vec3];
    const [p, q] = [sub(b, a), sub(c, a)];
    const n: Vec3 = [
      p[1] * q[2] - p[2] * q[1],
      p[2] * q[0] - p[0] * q[2],
      p[0] * q[1] - p[1] * q[0],
    ];
    const facing = folded(n);
    const bone = firstBone + PARTS.indexOf(look.part);
    for (let i = 1; i < corners.length - 1; i += 1) {
      for (const k of [0, i, i + 1]) {
        position.push(...corners[k]!);
        normal.push(...facing);
        uv.push(...(uvs?.[k] ?? [0, 0]).map((v) => Math.round(v * 65535)));
        joints.push(bone, 0, 0, 0);
        tint.push(...look.color, look.kind ?? KIND.matte);
      }
    }
  }

  // Um contorno (visto de cima, no sentido horário da tela) erguido de y0 a y1, com as
  // arestas chanfradas. `put` leva cada ponto ao lugar.
  function slab(
    outline: readonly Flat[],
    y0: number,
    y1: number,
    bevel: number,
    look: Look,
    put: (at: Vec3) => Vec3 = (at) => at,
  ) {
    const inner = outline.map(([x, z]): Flat => {
      const far = Math.max(...outline.map(([a]) => Math.abs(a)));
      const deep = Math.max(...outline.map(([, b]) => Math.abs(b)));
      return [x * (1 - bevel / far), z * (1 - bevel / deep)];
    });
    const ring = (flat: readonly Flat[], y: number) =>
      flat.map(([x, z]) => put([x, y, z]));
    const rings = [
      ring(inner, y0),
      ring(outline, y0 + bevel),
      ring(outline, y1 - bevel),
      ring(inner, y1),
    ];
    for (let r = 0; r < 3; r += 1) {
      const [low, high] = [rings[r]!, rings[r + 1]!];
      low.forEach((_, i) => {
        const j = (i + 1) % low.length;
        face([low[i]!, low[j]!, high[j]!, high[i]!], look);
      });
    }
    face(rings[3]!, look);
    face([...rings[0]!].reverse(), look);
  }

  const cut = (w: number, d: number, c: number): Flat[] => [
    [-w + c, d],
    [w - c, d],
    [w, d - c],
    [w, -d + c],
    [w - c, -d],
    [-w + c, -d],
    [-w, -d + c],
    [-w, d - c],
  ];
  const plate = (w: number, d: number): Flat[] => [
    [-w, d],
    [w, d],
    [w, -d],
    [-w, -d],
  ];

  // Caixa: o zero dela é o meio do fundo.
  const { width, height, depth } = BOX;
  const [w, d] = [width / 2, depth / 2];
  const outside = { part: "box", color: colors.box } as const;
  const inside = { part: "box", color: colors.lining } as const;
  slab(plate(w, d), 0, WALL, 0.001, outside);
  const walls: [half: number, away: number, turn: number][] = [
    [w, d, 0],
    [d, w, 1],
    [w, d, 2],
    [d, w, 3],
  ];
  // Um quarto de volta por vez: 0 = frente, 1 = direita de quem olha.
  const quarter =
    (n: number) =>
    ([x, y, z]: Vec3): Vec3 =>
      (
        [
          [x, y, z],
          [z, y, -x],
          [-x, y, -z],
          [-z, y, x],
        ] as const
      )[n]!;
  for (const [half, away, side] of walls) {
    const put = quarter(side);
    const quad = (z: number, flip: boolean): Vec3[] => {
      const all: Vec3[] = [
        [-half, 0, z],
        [half, 0, z],
        [half, height, z],
        [-half, height, z],
      ];
      return (flip ? all.reverse() : all).map(put);
    };
    if (side === 0) {
      face(quad(away, false), { ...outside, kind: KIND.label }, [
        [0, 1],
        [1, 1],
        [1, 0],
        [0, 0],
      ]);
    } else {
      face(quad(away, false), outside);
    }
    face(quad(away - WALL, true), inside);
    // A borda de cima da parede.
    face(
      (
        [
          [-half, height, away],
          [half, height, away],
          [half, height, away - WALL],
          [-half, height, away - WALL],
        ] as Vec3[]
      ).map(put),
      outside,
    );
  }
  // As abas giram na borda de cima. Deitadas para dentro (fechadas) elas apontam para -z.
  const flaps: [part: Part, half: number, long: number, lift: number][] = [
    ["flapFront", w, d, 0.0012],
    ["flapRight", d, w * 0.62, 0],
    ["flapBack", w, d, 0.0012],
    ["flapLeft", d, w * 0.62, 0],
  ];
  for (const [part, half, long, lift] of flaps) {
    const y = lift;
    const slim = half - 0.0015;
    const top: Vec3[] = [
      [-slim, y + 0.0025, 0],
      [slim, y + 0.0025, 0],
      [slim * 0.94, y + 0.0025, -long],
      [-slim * 0.94, y + 0.0025, -long],
    ];
    const under = top.map(([x, h, z]): Vec3 => [x, h - 0.0025, z]);
    face(top, { part, color: colors.box });
    face([...under].reverse(), { part, color: colors.lining });
    top.forEach((_, i) => {
      const j = (i + 1) % 4;
      face([under[i]!, under[j]!, top[j]!, top[i]!], {
        part,
        color: colors.box,
      });
    });
  }

  // Suportes: base, coluna e tampo.
  for (const [part, wide, deep] of [
    ["standA", 0.108, 0.09],
    ["standB", 0.15, 0.092],
  ] as const) {
    const look = { part, color: colors.stand };
    const c = 0.026;
    slab(cut(wide * 0.94, deep * 0.94, c), 0, 0.022, 0.003, look);
    slab(cut(wide * 0.78, deep * 0.78, c), 0.022, 0.398, 0.002, look);
    slab(cut(wide, deep, c), 0.398, STAND.height, 0.004, look);
  }

  // Martelo: o zero é onde a mão segura; o cabo sobe em y e a cabeça fica ao longo de z.
  const grip = { part: "hammer", color: colors.handle } as const;
  const steel = {
    part: "hammer",
    color: colors.metal,
    kind: KIND.metal,
  } as const;
  slab(cut(0.0072, 0.0088, 0.003), -0.045, 0.128, 0.0015, grip);
  const lying = ([x, y, z]: Vec3): Vec3 => [x, 0.122 - z, y];
  slab(cut(0.0155, 0.0155, 0.005), -0.012, 0.047, 0.003, steel, lying);
  slab(cut(0.011, 0.011, 0.0035), -0.036, -0.012, 0.0015, steel, lying);
  slab(cut(0.0145, 0.0145, 0.005), -0.049, -0.035, 0.002, steel, lying);

  const count = position.length / 3;
  const weights = new Uint8Array(count * 4);
  for (let i = 0; i < count; i += 1) weights[i * 4] = 255;
  return {
    count,
    position: new Float32Array(position),
    normal: new Int8Array(normal),
    uv: new Uint16Array(uv),
    joints: new Uint8Array(joints),
    weights,
    tint: new Uint8Array(tint),
  };
}
