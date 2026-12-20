// Resolução do canvas: decisão pura, testada à parte (tests/unit/carouselQuality.test.ts).
// A mediana de uma janela curta de quadros (já sem os primeiros depois de acordar ou de
// subir uma textura) manda: um engasgo isolado não deixa a cena borrada para sempre.
export const QUALITY_WINDOW = 6;
const SLOW_MS = 45;
const FLOOR = 0.48;

export function adaptQuality(quality: number, frames: number[]): number {
  if (frames.length < QUALITY_WINDOW) return quality;
  const sorted = [...frames].sort((a, b) => a - b);
  const median =
    ((sorted[(sorted.length - 1) >> 1] ?? 0) +
      (sorted[sorted.length >> 1] ?? 0)) /
    2;
  const next = quality * 0.7;
  return median > SLOW_MS && next >= FLOOR ? next : quality;
}
