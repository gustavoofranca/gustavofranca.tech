// O que uma seção diz ao motor sobre a pedra na parada dela. Fora da história do rubi
// ninguém diz nada: pedra pronta, à vista e na pose do HTML.
export interface Stone {
  // Da bruta (0) à pronta (1).
  cut: number;
  // Se aparece, de 0 a 1.
  show: number;
  // Soma-se à pose da parada, em radianos.
  turn: readonly [number, number, number];
  // Clarão, de 0 a 1.
  spark: number;
}

const READY: Stone = { cut: 1, show: 1, turn: [0, 0, 0], spark: 0 };
const stones = new WeakMap<Element, Stone>();

export const stoneAt = (stop: Element): Stone => stones.get(stop) ?? READY;

export function setStone(stop: Element, stone: Stone | null) {
  if (stone) stones.set(stop, stone);
  else stones.delete(stop);
}
