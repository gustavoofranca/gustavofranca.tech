import { clamp, mix, smooth } from "./math";

// Em que ponto do caminho a pedra está. As alturas são as das paradas em relação ao meio da
// janela, em janelas: negativa já passou, positiva ainda vem.

// Até esta distância entre duas paradas a pedra atravessa a tela de uma à outra; mais longe,
// sai com a página e entra de novo com a parada seguinte, sem cruzar o texto do caminho.
export const NEAR = 1.9;
// No celular o texto ocupa a largura toda: ela só voa entre paradas vizinhas, como a da
// abertura e a do Sobre.
export const NEAR_SMALL = 1.3;
// A viagem usa quase toda a rolagem entre as paradas, para a pedra ir devagar: sai logo
// (HOLD, em janelas) e, quando sobra caminho, espera nas pontas (FLIGHT é o máximo voando).
const HOLD = 0.1;
const FLIGHT = 0.9;

export interface Leg {
  // Parada de onde a pedra sai; a seguinte é para onde vai.
  index: number;
  travel: number;
  fade: number;
}

// Em quais trechos (de cada parada para a seguinte) a pedra voa. `apart` marca a parada em
// que ela não chega voando: sai de cena e aparece lá.
export const flights = (
  middles: readonly number[],
  near: number,
  apart: readonly boolean[] = [],
): boolean[] =>
  middles
    .slice(1)
    .map((middle, i) => middle - middles[i]! <= near && !apart[i + 1]);

export function route(
  middles: readonly number[],
  flies: readonly boolean[],
): Leg {
  let index = 0;
  middles.forEach((middle, i) => {
    if (middle <= 0) index = i;
  });
  const from = middles[index]!;
  const to = middles[index + 1];
  // Antes da primeira parada, ou depois da última.
  if (from > 0 || to === undefined) return { index, travel: 0, fade: 1 };

  const distance = to - from;
  if (flies[index]) {
    const hold = Math.max(HOLD, (distance - FLIGHT) / 2);
    return {
      index,
      travel: smooth((-from - hold) / (distance - 2 * hold)),
      fade: 1,
    };
  }
  const done = clamp(-from / distance);
  const toMiddle = Math.abs(done - 0.5) * distance;
  return {
    index,
    travel: done < 0.5 ? 0 : 1,
    fade: clamp((toMiddle - 0.02) / 0.12),
  };
}

// O caminho todo num número só (parada + viagem). A pedra persegue a rolagem em vez de
// pular com ela; onde some e aparece, vai direto.
export function glide(
  shown: number,
  target: number,
  part: number,
  flies: readonly boolean[],
): number {
  const end = Math.max(shown, target);
  for (let leg = Math.floor(Math.min(shown, target)); leg < end; leg++) {
    if (!flies[leg]) return target;
  }
  return Math.abs(target - shown) < 0.001 ? target : mix(shown, target, part);
}
