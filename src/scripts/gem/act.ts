// O que a história diz a quem desenha: em que passo a rolagem está e onde fica o palco.
// Quem publica é src/scripts/story.ts; quem lê é o motor do rubi, para pôr o boneco em cena.

export interface Act {
  // Passo da linha do tempo (src/lib/storyline.ts).
  time: number;
  // O palco, preso na janela, e a parada do rubi dentro dele.
  stage: HTMLElement;
  gem: HTMLElement;
  // A seção inteira e o corte em ângulo, em px: é o tanto dela que o capítulo de baixo cobre.
  section: HTMLElement;
  cut: number;
  // Lugar do boneco de pé: a base e a altura dele.
  mark: HTMLElement;
}

let now: Act | null = null;
let ready: (() => void) | null = null;

export const act = () => now;

export function setAct(next: Act | null) {
  now = next;
}

// Com o boneco em cena, a caixa e o lugar da pedra são dele, não do CSS.
export const FIGURE_ON = "figure-on";
export const figureOn = () =>
  document.documentElement.classList.contains(FIGURE_ON);

// O boneco entrou ou saiu: a história refaz o quadro dela.
export function onCast(call: (() => void) | null) {
  ready = call;
}

export function setCast(on: boolean) {
  document.documentElement.classList.toggle(FIGURE_ON, on);
  ready?.();
}
