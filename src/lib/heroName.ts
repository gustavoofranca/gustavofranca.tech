// Largura das letras do nome gigante do topo. A fonte do nome ("Archivo Nome") abre o
// eixo de largura de 62% a 125%. O bloco rubi corre pelo nome e a letra sob ele alarga;
// as outras encolhem, de modo que a soma das larguras não muda e o nome não estoura a
// tela em posição nenhuma. Sem dependências: o script do topo e
// o teste usam o mesmo cálculo.

export const HERO_NAME = "Gustavo";
export const STRETCH_MIN = 62;
export const STRETCH_MAX = 125;
// Posição inicial do bloco (fração da largura do topo), a mesma do CSS estático.
export const HERO_X0 = 0.6;

// Cada letra parte desta largura e recebe uma parte de EXTRA, em proporção ao peso.
const BASE = 66;
const EXTRA = 150;
// A letra mais larga não passa do limite do eixo: o que sobra vai para as vizinhas.
const ROOM = STRETCH_MAX - BASE;

const clamp = (x: number, min: number, max: number) =>
  Math.min(max, Math.max(min, x));

/**
 * `font-stretch` (em %) de cada uma das `count` letras com o bloco em `x` (0 a 1, da
 * esquerda para a direita; fora disso é limitado). Peso gaussiano em torno da letra sob
 * o bloco, normalizado para a soma ser sempre `count * BASE + EXTRA`.
 */
export function letterWidths(count: number, x: number): number[] {
  const center = clamp(x, 0, 1) * count - 0.5;
  const weights = Array.from({ length: count }, (_, i) =>
    Math.exp(-((i - center) ** 2) / 1.7),
  );
  const extra = new Array<number>(count).fill(0);
  // Reparte o EXTRA; quem passa do limite fica no limite e o excedente é repartido de
  // novo entre os demais. Termina em no máximo `count` voltas.
  const free = new Set(weights.keys());
  let left = EXTRA;
  while (free.size > 0 && left > 1e-9) {
    const total = [...free].reduce((sum, i) => sum + weights[i]!, 0);
    const capped: number[] = [];
    for (const i of free) {
      if (extra[i]! + (weights[i]! / total) * left > ROOM) capped.push(i);
    }
    if (capped.length === 0) {
      for (const i of free) extra[i]! += (weights[i]! / total) * left;
      break;
    }
    for (const i of capped) {
      left -= ROOM - extra[i]!;
      extra[i] = ROOM;
      free.delete(i);
    }
  }
  return extra.map((e) => BASE + e);
}
