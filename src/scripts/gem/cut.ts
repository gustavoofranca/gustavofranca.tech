// A lapidação do rubi: a pedra é a interseção de semiespaços (normal · ponto <= distância),
// um por faceta. É só isto que o shader recebe: sem malha, cada raio acha a faceta exata e
// as arestas saem retas em qualquer tamanho.

import { mix, smooth } from "./math";

export type Plane = readonly [x: number, y: number, z: number, d: number];

// Anel do perfil: quanto do contorno sobra naquela altura (1 = cintura da pedra).
type Ring = readonly [reach: number, z: number];

export interface Outline {
  // Meia largura e meia altura da pedra vista de frente, e o corte dos cantos.
  width: number;
  height: number;
  corner: number;
}

export const OUTLINE: Outline = { width: 0.8, height: 1.06, corner: 0.34 };

// Faceta que toca dois anéis vizinhos, virada para o ângulo `turn` (0 = direita).
function facet(turn: number, reach: number, a: Ring, b: Ring): Plane {
  const run = (a[0] - b[0]) * reach;
  const rise = b[1] - a[1];
  const long = Math.hypot(run, rise);
  const out = Math.abs(rise) / long;
  const up = (Math.sign(rise) * run) / long;
  return [
    Math.cos(turn) * out,
    Math.sin(turn) * out,
    up,
    out * a[0] * reach + up * a[1],
  ];
}

// Distância do centro ao contorno octogonal em cada um dos oito lados.
function sides({ width, height, corner }: Outline): [number, number][] {
  const cut = (width + height - corner) * Math.SQRT1_2;
  return Array.from({ length: 8 }, (_, i) => [
    (i * Math.PI) / 4,
    i % 2 === 1 ? cut : i % 4 === 0 ? width : height,
  ]);
}

export const CROWN: readonly Ring[] = [
  [1, 0.05],
  [0.88, 0.19],
  [0.74, 0.29],
  [0.62, 0.34],
];
// Perto da ponta o pavilhão é raso: ali a luz atravessa e a página aparece refratada. Em
// volta ele é íngreme e devolve a luz (reflexão total), que é de onde vem o brilho.
export const PAVILION: readonly Ring[] = [
  [1, -0.05],
  [0.8, -0.34],
  [0.52, -0.56],
  [0, -0.76],
];

// Em leque: em quantas facetas cada lado se divide, por degrau, e a abertura entre elas.
const FAN = [
  { crown: [0], pavilion: [0] },
  { crown: [-0.13, 0.13], pavilion: [-0.15, 0.15] },
  { crown: [0], pavilion: [-0.24, 0, 0.24] },
];

export function cutGem(outline: Outline): Plane[] {
  const planes: Plane[] = [[0, 0, 1, CROWN[CROWN.length - 1]![1]]];
  sides(outline).forEach(([turn, reach], side) => {
    planes.push([Math.cos(turn), Math.sin(turn), 0, reach]);
    // Os cantos são estreitos: abrem menos.
    const open = side % 2 === 1 ? 0.6 : 1;
    for (const [rings, part] of [
      [CROWN, "crown"],
      [PAVILION, "pavilion"],
    ] as const) {
      FAN.forEach((fan, step) => {
        for (const angle of fan[part]) {
          planes.push(
            facet(
              turn + angle * open,
              reach * (1 + Math.abs(angle) * 0.08),
              rings[step]!,
              rings[step + 1]!,
            ),
          );
        }
      });
    }
  });
  return planes;
}

type Point = readonly [number, number, number];

const dot = (plane: Plane, [x, y, z]: Point) =>
  plane[0] * x + plane[1] * y + plane[2] * z;

const farthest = (plane: Plane, points: readonly Point[]) =>
  Math.max(...points.map((point) => dot(plane, point)));

// Os cantos da pedra pronta: o contorno octogonal em cada anel do perfil.
function gemCorners(outline: Outline): Point[] {
  const { width: w, height: h, corner: c } = outline;
  const contour = [
    [w, h - c],
    [w - c, h],
  ].flatMap(([x, y]) =>
    [1, -1].flatMap((sx) => [1, -1].map((sy) => [x! * sx, y! * sy] as const)),
  );
  return [...CROWN, ...PAVILION].flatMap(([reach, z]) =>
    contour.map(([x, y]): Point => [x * reach, y * reach, z]),
  );
}

// Onde três planos se cruzam, se esse ponto for da pedra.
function rockCorners(planes: readonly Plane[]): Point[] {
  const points: Point[] = [];
  planes.forEach((a, i) => {
    planes.slice(i + 1).forEach((b, j) => {
      const u = [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
      ] as const;
      for (const c of planes.slice(i + j + 2)) {
        const det = u[0] * c[0] + u[1] * c[1] + u[2] * c[2];
        if (Math.abs(det) < 1e-6) continue;
        const v = [
          a[3] * b[0] - b[3] * a[0],
          a[3] * b[1] - b[3] * a[1],
          a[3] * b[2] - b[3] * a[2],
        ] as const;
        const point: Point = [
          (c[3] * u[0] + v[1] * c[2] - v[2] * c[1]) / det,
          (c[3] * u[1] + v[2] * c[0] - v[0] * c[2]) / det,
          (c[3] * u[2] + v[0] * c[1] - v[1] * c[0]) / det,
        ];
        if (planes.every((plane) => dot(plane, point) <= plane[3] + 1e-6)) {
          points.push(point);
        }
      }
    });
  });
  return points;
}

// Lascas da pedra bruta: direção e folga sobre a pedra pronta. Escolhidas à mão para o
// contorno sair torto, com um lado mais gordo que o outro.
const CHIPS: readonly Plane[] = [
  [0.25, 0.2, 1, 0.16],
  [-0.75, 0.35, 0.7, 0.08],
  [0.7, -0.5, 0.65, 0.12],
  [-0.15, -0.85, 0.6, 0.1],
  [1, 0.25, 0.1, 0.1],
  [0.75, 0.8, 0.25, 0.05],
  [0.1, 1, -0.05, 0.14],
  [-0.7, 0.85, 0.05, 0.12],
  [-1, -0.1, 0.12, 0.07],
  [-0.8, -0.75, 0, 0.1],
  [0.2, -1, -0.2, 0.08],
  [0.85, -0.7, -0.15, 0.13],
  [0.5, 0.35, -0.9, 0.12],
  [-0.65, 0.2, -0.85, 0.16],
  [0.1, -0.6, -0.9, 0.1],
];

function rockAround(corners: readonly Point[]): Plane[] {
  return CHIPS.map(([x, y, z, spare]) => {
    const long = Math.hypot(x, y, z);
    const side: Plane = [x / long, y / long, z / long, 0];
    // As facetas em leque passam um pouco dos cantos do contorno.
    return [side[0], side[1], side[2], farthest(side, corners) * 1.04 + spare];
  });
}

// Quanto do trabalho cada faceta leva, da primeira lasca ao polimento.
const STROKE = 0.16;
// O degrau de cada faceta de um lado, na ordem de cutGem(); antes delas vem o contorno.
const STEPS = (["crown", "pavilion"] as const).flatMap((part) =>
  FAN.flatMap((fan, step) => fan[part].map(() => step)),
);
const PER_SIDE = STEPS.length + 1;

// Quando cada plano de cutGem() entra: primeiro a mesa, depois o contorno, lado a lado, e
// então a coroa e o pavilhão, degrau por degrau, dando a volta na pedra.
function startOf(plane: number): number {
  if (plane === 0) return 0;
  const side = Math.floor((plane - 1) / PER_SIDE);
  const facet = (plane - 1) % PER_SIDE;
  // Lados opostos em seguida: a pedra encolhe por igual.
  const turn = (side % 4) * 2 + (side >> 2);
  if (facet === 0) return 0.07 + turn * 0.034;
  const step = STEPS[facet - 1]!;
  return Math.min(1 - STROKE, 0.33 + step * 0.17 + turn * 0.021);
}
export interface Cut {
  // Planos em fila, quatro números cada: os `polished` primeiros são facetas.
  flat: Float32Array;
  count: number;
  polished: number;
}

// Da pedra bruta (0) à pronta (1): cada faceta desce de fora da pedra até o lugar dela.
export class Carving {
  private readonly finished: { plane: Plane; from: number; start: number }[];
  private readonly rock: Plane[];

  constructor(outline: Outline) {
    this.rock = rockAround(gemCorners(outline));
    const corners = rockCorners(this.rock);
    this.finished = cutGem(outline).map((plane, i) => ({
      plane,
      from: farthest(plane, corners),
      start: startOf(i),
    }));
  }

  at(cut: number): Cut {
    const facets = this.finished.flatMap(({ plane, from, start }) => {
      const done = smooth((cut - start) / STROKE);
      const [x, y, z, d] = plane;
      return done > 0 ? [[x, y, z, mix(from, d, done)] as const] : [];
    });
    const all = cut < 1 ? [...facets, ...this.rock] : facets;
    return {
      flat: new Float32Array(all.flat()),
      count: all.length,
      polished: facets.length,
    };
  }
}
