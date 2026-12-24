// A lapidação do rubi: a pedra é a interseção de semiespaços (normal · ponto <= distância),
// um por faceta. É só isto que o shader recebe: sem malha, cada raio acha a faceta exata e
// as arestas saem retas em qualquer tamanho.

export type Plane = readonly [x: number, y: number, z: number, d: number];

// Anel do perfil: quanto do contorno sobra naquela altura (1 = cintura da pedra).
type Ring = readonly [reach: number, z: number];

export interface Outline {
  // Meia largura e meia altura da pedra vista de frente, e o corte dos cantos.
  width: number;
  height: number;
  corner: number;
}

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
