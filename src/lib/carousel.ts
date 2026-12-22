// Contas do carrossel de projetos da home, sem DOM: o script e os testes usam as mesmas.

const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value));

const smoothstep = (x: number) => x * x * (3 - 2 * x);

// Índice dentro de [0, count), dando a volta nas pontas.
export function wrapIndex(index: number, count: number): number {
  if (count <= 0) return 0;
  return ((index % count) + count) % count;
}

// Para onde ir ao andar `delta` projetos. Um projeto: fica. Dois: para nas pontas.
// Três ou mais: dá a volta.
export function targetIndex(
  current: number,
  delta: number,
  count: number,
): number {
  if (count <= 1) return 0;
  if (count === 2) return clamp(current + delta, 0, 1);
  return wrapIndex(current + delta, count);
}

// O projeto atual e os vizinhos, sem repetir: só estes baixam imagem.
export function visibleIndexes(current: number, count: number): number[] {
  if (count <= 0) return [];
  return [
    ...new Set([
      wrapIndex(current - 1, count),
      wrapIndex(current, count),
      wrapIndex(current + 1, count),
    ]),
  ];
}

// Rolagem (px desde o início da faixa) → posição fracionária do carrossel. Cada projeto
// tem uma parada: só o miolo da fração (de 0,2 a 0,8) anda, com saída e chegada suaves.
export function scrollToPosition(
  scrolled: number,
  step: number,
  count: number,
): number {
  if (step <= 0 || count <= 1) return 0;
  const q = clamp(scrolled / step - 0.25, 0, count - 1);
  const base = Math.floor(q);
  const fraction = smoothstep(clamp((q - base - 0.2) / 0.6));
  return Math.min(base + fraction, count - 1);
}

// Inverso: a rolagem em que o projeto `index` está parado no centro.
export function positionToScroll(index: number, step: number): number {
  return step * (index + 0.25);
}
