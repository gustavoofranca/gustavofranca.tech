import { clamp, smooth } from "./math";

// Em que ponto do caminho a pedra está. As alturas são as das paradas em relação ao meio da
// janela, em janelas: negativa já passou, positiva ainda vem.

// Até esta distância entre duas paradas a pedra atravessa a tela de uma à outra; mais longe,
// sai com a página e entra de novo com a parada seguinte, sem cruzar o texto do caminho.
export const NEAR = 1.9;
// O quanto ela pode se afastar do meio da janela enquanto ainda está presa a uma parada.
const HOLD = 0.3;

export interface Leg {
  // Parada de onde a pedra sai; a seguinte é para onde vai.
  index: number;
  travel: number;
  fade: number;
}

// `apart` marca a parada em que a pedra não chega voando: sai de cena e aparece lá.
export function route(
  middles: readonly number[],
  near: number,
  apart: readonly boolean[] = [],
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
  const done = clamp(-from / distance);
  if (distance <= near && !apart[index + 1]) {
    const hold = Math.min(0.3, HOLD / distance);
    return {
      index,
      travel: smooth((done - hold) / (1 - 2 * hold)),
      fade: 1,
    };
  }
  const toMiddle = Math.abs(done - 0.5) * distance;
  return {
    index,
    travel: done < 0.5 ? 0 : 1,
    fade: clamp((toMiddle - 0.02) / 0.12),
  };
}
