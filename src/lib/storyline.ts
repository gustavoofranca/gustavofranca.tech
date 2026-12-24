// A história do rubi na home, em função da rolagem. O tempo é contado em passos: 0 é a
// seção encostando no topo da janela, STORY_LENGTH é o fim dela.

export interface StoryMoment {
  // Quadro à vista, de 0 a 3; no meio do caminho entre dois, a fração.
  panel: number;
  // A caixa: quanto já caiu no lugar e quanto as abas abriram. Ela sai com o quadro dela.
  drop: number;
  lid: number;
  // A pedra: se aparece, quanto subiu para fora da caixa e quanto já foi lapidada.
  show: number;
  rise: number;
  cut: number;
  // O final: ela cresce e vira.
  finale: number;
}

export const STORY_LENGTH = 8.4;

const part = (now: number, from: number, to: number) =>
  Math.max(0, Math.min(1, (now - from) / (to - from)));

// Arranca e para sem tranco.
const eased = (k: number) => k * k * (3 - 2 * k);

export function storyAt(time: number): StoryMoment {
  const now = Math.min(time, STORY_LENGTH);
  const over = (from: number, to: number) => eased(part(now, from, to));
  return {
    panel: over(1, 2) + over(3.4, 4.4) + over(6.7, 7.6),
    drop: over(-0.7, 0),
    lid: over(1.9, 2.7),
    show: part(now, 2.2, 2.3),
    rise: over(2.3, 3.2),
    // Um corte atrás do outro, no passo de quem rola.
    cut: part(now, 4.4, 6.7),
    finale: over(7.3, 8.3),
  };
}
