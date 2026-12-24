/*! Refração adaptada de Liquid Glass (https://github.com/millkivey/liquid-glass, b707f7e),
    Copyright (c) 2026 millkivey, licença MIT: ver THIRD_PARTY.md. */

// A ótica do vidro, sem DOM: quanto a página aparece deslocada atrás de cada ponto da peça.
// O resultado vira a imagem que o filtro SVG lê (src/scripts/glass.ts).

export interface Shape {
  width: number;
  height: number;
  // Tamanho do canto; `bevel` corta em ângulo, senão arredonda.
  radius: number;
  bevel: boolean;
}

export interface Cut {
  // Largura da borda inclinada e espessura do vidro, em px.
  edge: number;
  thick: number;
  // Distância entre o vidro e a página, em px: mais longe, entorta mais.
  gap: number;
  // Acima de 1 o meio aumenta o que está atrás, como uma lupa.
  zoom: number;
}

// `corner-shape: bevel` lido de volta: o Chrome passou a responder `superellipse(0)`.
export const isBevel = (cornerShape: string): boolean =>
  /^(bevel|superellipse\(0\))/.test(cornerShape);

// Índice de refração do vidro comum; o do rubi é 1,77.
const INDEX = 1.5;

// Altura da superfície: `t` vai de 0 na beirada a 1 onde o topo fica plano.
const rise = (t: number) => (1 - (1 - t) ** 4) ** 0.25;

// A quantos px para dentro se enxerga, a `depth` px da beirada (lei de Snell).
export function bendAt(depth: number, { edge, thick, gap }: Cut): number {
  if (depth >= edge) return 0;
  const step = 1e-3;
  const t = Math.min(1 - step, Math.max(step, depth / edge));
  const slope =
    ((rise(t + step) - rise(t - step)) / (2 * step)) * (thick / edge);
  const a = Math.atan(slope);
  const b = Math.asin(Math.sin(a) / INDEX);
  return (rise(Math.max(0, depth) / edge) * thick + gap) * Math.tan(a - b);
}

// Distância de um ponto até a beirada e para que lado fica o meio. `x` e `y` contam a partir
// do centro da peça.
export function rim(
  x: number,
  y: number,
  { width, height, radius, bevel }: Shape,
): { depth: number; inX: number; inY: number } {
  const right = width / 2 - Math.abs(x);
  const down = height / 2 - Math.abs(y);
  const sideX = x < 0 ? 1 : -1;
  const sideY = y < 0 ? 1 : -1;
  if (!bevel && right < radius && down < radius) {
    const fromX = radius - right;
    const fromY = radius - down;
    const far = Math.hypot(fromX, fromY) || 1;
    return {
      depth: radius - far,
      inX: (sideX * fromX) / far,
      inY: (sideY * fromY) / far,
    };
  }
  const corner = bevel ? (right + down - radius) * Math.SQRT1_2 : Infinity;
  if (corner < right && corner < down) {
    return {
      depth: corner,
      inX: sideX * Math.SQRT1_2,
      inY: sideY * Math.SQRT1_2,
    };
  }
  return right < down
    ? { depth: right, inX: sideX, inY: 0 }
    : { depth: down, inX: 0, inY: sideY };
}

// Uma imagem de setas: vermelho é o desvio em x, verde em y, 128 é "fica onde está".
export interface Arrows {
  pixels: Uint8ClampedArray<ArrayBuffer>;
  // O maior desvio, em px: a escala da imagem.
  reach: number;
}

function draw(
  { width, height }: Shape,
  arrow: (x: number, y: number) => readonly [number, number],
): Arrows {
  const moves = new Float32Array(width * height * 2);
  let reach = 0;
  for (let i = 0; i < width * height; i++) {
    const x = (i % width) + 0.5 - width / 2;
    const y = Math.floor(i / width) + 0.5 - height / 2;
    const [right, down] = arrow(x, y);
    moves[i * 2] = right;
    moves[i * 2 + 1] = down;
    reach = Math.max(reach, Math.abs(right), Math.abs(down));
  }
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    pixels[i * 4] = 128 + (127 * moves[i * 2]!) / (reach || 1);
    pixels[i * 4 + 1] = 128 + (127 * moves[i * 2 + 1]!) / (reach || 1);
    pixels[i * 4 + 3] = 255;
  }
  return { pixels, reach };
}

// O desvio da página atrás da peça.
export function bendMap(shape: Shape, cut: Cut): Arrows {
  const pull = 1 - 1 / cut.zoom;
  return draw(shape, (x, y) => {
    const { depth, inX, inY } = rim(x, y, shape);
    const bend = bendAt(Math.max(0, depth), cut);
    return [inX * bend - x * pull, inY * bend - y * pull];
  });
}

// O desvio extra ao longo da beirada, que separa as cores como num prisma.
export function prismMap(shape: Shape, edge: number): Arrows {
  return draw(shape, (x, y) => {
    const { depth, inX, inY } = rim(x, y, shape);
    const near = Math.max(0, 1 - (1.6 * Math.max(0, depth)) / edge);
    return [inY * near, -inX * near];
  });
}
