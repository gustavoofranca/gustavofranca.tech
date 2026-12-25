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

export const STORY_LENGTH = 10.4;

// Quando cada coisa acontece, do começo ao fim. O boneco segue as mesmas marcas.
export const CUES = {
  drop: [-0.6, 0],
  walks: [
    [1.2, 2.3],
    [4.4, 5.5],
    [8.2, 9.2],
  ],
  lid: [2.8, 3.4],
  rise: [3.4, 4.1],
  cut: [6.1, 7.9],
  finale: [9.1, 10],
} as const;

export type Span = readonly [from: number, to: number];

export const part = (now: number, [from, to]: Span) =>
  Math.max(0, Math.min(1, (now - from) / (to - from)));

// Arranca e para sem tranco.
export const eased = (now: number, span: Span) => {
  const k = part(now, span);
  return k * k * (3 - 2 * k);
};

export function storyAt(time: number): StoryMoment {
  const now = Math.min(time, STORY_LENGTH);
  return {
    panel: CUES.walks.reduce((sum, walk) => sum + eased(now, walk), 0),
    drop: eased(now, CUES.drop),
    lid: eased(now, CUES.lid),
    // A pedra aparece com a caixa quase aberta, um instante antes de subir.
    show: part(now, [CUES.rise[0] - 0.1, CUES.rise[0]]),
    rise: eased(now, CUES.rise),
    // Um corte atrás do outro, no passo de quem rola.
    cut: part(now, CUES.cut),
    finale: eased(now, CUES.finale),
  };
}
