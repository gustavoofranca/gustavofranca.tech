import type { Kit, Tone } from "../kit";
import { cap } from "./capelo";
import { burger } from "./hamburguer";
import { chapel } from "./igreja";
import { gamepad } from "./controle";
import { lens } from "./lupa";
import { letters } from "./letras";
import { robot } from "./robo";
import { stack } from "./camadas";
import { stairs } from "./escada";

export interface Moment {
  // Quanto da seção já passou (0 a 1).
  scroll: number;
  // Segundos; parado quando a cena descansa.
  time: number;
  // Ponteiro em relação ao objeto, de -1 a 1 (0 sem mouse).
  lookX: number;
  lookY: number;
  // Item em destaque (camada da stack, degrau), com casas decimais na passagem.
  step: number;
  steps: number;
  // Lugar mais alto que largo (celular em pé).
  tall: boolean;
  word: string;
  tone: Tone;
}

export interface Sculpture {
  // Espaço que o objeto ocupa, em unidades dele: a direção encaixa isto no lugar da página.
  size(moment: Moment): readonly [width: number, height: number];
  // Inclinação e giro de repouso.
  pitch: number;
  yaw: number;
  // Quanto a rolagem gira o objeto.
  swing: number;
  // Altura do chão que recebe a sombra (null: o objeto flutua).
  floor: number | null | ((moment: Moment) => number);
  build(kit: Kit, moment: Moment): void;
}

export const SCULPTURES = {
  letras: letters,
  robo: robot,
  lumina: lens,
  "conexao-metodista": chapel,
  checkpoint: gamepad,
  "restaurant-management": burger,
  "prime-edu": cap,
  camadas: stack,
  escada: stairs,
} as const satisfies Record<string, Sculpture>;

export type SculptureName = keyof typeof SCULPTURES;
export const isSculpture = (name: string): name is SculptureName =>
  name in SCULPTURES;
