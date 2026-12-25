// Contas do movimento do rubi. Matrizes 3×3 por colunas, como o WebGL recebe.

export type Mat3 = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

export const clamp = (n: number, low = 0, high = 1): number =>
  Math.max(low, Math.min(high, n));

export const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

export const smooth = (t: number): number => {
  const k = clamp(t);
  return k * k * (3 - 2 * k);
};

// Quanto de um caminho já foi andado, independente da taxa de quadros.
export const follow = (seconds: number, speed: number): number =>
  1 - Math.exp(-seconds * speed);

function times(a: Mat3, b: Mat3): Mat3 {
  const at = (row: number, col: number) =>
    a[row]! * b[col * 3]! +
    a[row + 3]! * b[col * 3 + 1]! +
    a[row + 6]! * b[col * 3 + 2]!;
  return [
    at(0, 0),
    at(1, 0),
    at(2, 0),
    at(0, 1),
    at(1, 1),
    at(2, 1),
    at(0, 2),
    at(1, 2),
    at(2, 2),
  ];
}

// Rola no próprio eixo (z), depois vira para os lados (y) e por fim tomba (x), em radianos.
export function turned(x: number, y: number, z: number): Mat3 {
  const [cx, sx] = [Math.cos(x), Math.sin(x)];
  const [cy, sy] = [Math.cos(y), Math.sin(y)];
  const [cz, sz] = [Math.cos(z), Math.sin(z)];
  return times(
    times([1, 0, 0, 0, cx, sx, 0, -sx, cx], [cy, 0, -sy, 0, 1, 0, sy, 0, cy]),
    [cz, sz, 0, -sz, cz, 0, 0, 0, 1],
  );
}
