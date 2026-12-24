import { pushed } from "./motion";

// Contas do cursor próprio, sem DOM: o script e os testes usam as mesmas.

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
  // Cantos cortados em ângulo, como os botões; senão, redondos.
  bevel?: boolean;
}

export interface Corner {
  radius: number;
  bevel: boolean;
}

// Quanto o corte em ângulo cresce por px de folga para a lente ficar paralela a ele.
const BEVEL_STEP = 2 - Math.SQRT2;

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Point {
  x: number;
  y: number;
}

export type CursorKind =
  "none" | "link" | "glass" | "cover" | "gem" | "word" | "text";

// `closest` mínimo em vez de `Element`: o teste roda sem DOM.
export function cursorKind(
  el: { closest(selectors: string): unknown } | null,
): CursorKind {
  if (!el) return "none";
  if (el.closest("input, textarea, select, [contenteditable]")) return "text";
  if (el.closest(".glass-button")) return "glass";
  if (el.closest("a[data-cursor-cover]")) return "cover";
  if (el.closest("a, button, summary, label, [role=button], [role=option]")) {
    return "link";
  }
  // Só com a cena ligada: a imagem parada não responde ao arrasto.
  if (el.closest("html.gem-on [data-gem]")) return "gem";
  if (el.closest("[data-lens]")) return "word";
  return "none";
}

// Diâmetro da lente solta; no rubi e nas letras gigantes ela cresce.
const REST = 44;
const LARGE = { gem: 92, word: 136 };

export const around = ({ x, y }: Point, size = REST): Box => ({
  x,
  y,
  width: size,
  height: size,
  radius: size / 2,
});

export const aroundLarge = (pointer: Point, kind: "gem" | "word"): Box =>
  around(pointer, LARGE[kind]);

const LABEL = { side: 22, height: 48 };

// A pílula com o convite, em cima de uma capa.
export const aroundLabel = ({ x, y }: Point, text: number): Box => ({
  x,
  y,
  width: text + 2 * LABEL.side,
  height: LABEL.height,
  radius: LABEL.height / 2,
});

// O botão de vidro inteiro: a lente toma a forma dele e some.
export const over = (rect: Rect, corner: Corner): Box => ({
  x: rect.left + rect.width / 2,
  y: rect.top + rect.height / 2,
  width: rect.width,
  height: rect.height,
  ...corner,
});

// Folga entre o elemento e a beirada da lente. Botões vizinhos ficam a 12 px.
const BOX_GAP = 5;
const TEXT_GAP = { x: 11, y: 8 };
const TEXT_RADIUS = 18;
// Quanto a lente cede na direção do ponteiro, em px.
const GIVE = 3;

// A lente em volta de um link. `corner` são os cantos de quem tem caixa visível (fundo ou
// borda): a lente fica paralela a eles. Sem ele é texto solto, medido pelas letras.
export function aroundLink(rect: Rect, pointer: Point, corner?: Corner): Box {
  const boxed = corner !== undefined;
  const gap = boxed ? { x: BOX_GAP, y: BOX_GAP } : TEXT_GAP;
  const width = rect.width + 2 * gap.x;
  const height = rect.height + 2 * gap.y;
  const middle = {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  };
  const give = (distance: number) =>
    boxed ? 0 : Math.max(-GIVE, Math.min(GIVE, distance * 0.12));
  const bevel = corner?.bevel ?? false;
  const wanted = !corner
    ? TEXT_RADIUS
    : corner.radius && corner.radius + BOX_GAP * (bevel ? BEVEL_STEP : 1);
  return {
    x: middle.x + give(pointer.x - middle.x),
    y: middle.y + give(pointer.y - middle.y),
    width,
    height,
    radius: Math.min(wanted, width / 2, height / 2),
    bevel,
  };
}

// Um link do tamanho da tela não tem o que contornar, e desenhar a refração de uma lente
// assim trava a página. Em px².
const MOST = 120_000;
export const wraps = ({ width, height }: Pick<Box, "width" | "height">) =>
  width * height <= MOST;

const SIDES = ["x", "y", "width", "height", "radius"] as const;
type Speed = Record<(typeof SIDES)[number], number>;

export interface Lens {
  box: Box;
  speed: Speed;
}

export const resting = (box: Box): Lens => ({
  box,
  speed: { x: 0, y: 0, width: 0, height: 0, radius: 0 },
});

// Um passo da mola, em posição e tamanho. A forma estica um pouco além e volta, como gota.
export function follow({ box, speed }: Lens, goal: Box, seconds: number): Lens {
  const next = resting({ ...goal });
  for (const side of SIDES) {
    [next.box[side], next.speed[side]] = pushed(
      box[side],
      speed[side],
      goal[side],
      seconds,
      620,
      38,
    );
  }
  next.box.width = Math.max(0, next.box.width);
  next.box.height = Math.max(0, next.box.height);
  next.box.radius = Math.max(0, next.box.radius);
  return next;
}

export const settled = ({ box, speed }: Lens, goal: Box): boolean =>
  SIDES.every(
    (side) =>
      Math.abs(box[side] - goal[side]) < 0.1 && Math.abs(speed[side]) < 2,
  );

// O quanto a gota se alonga na direção em que corre: 0 parada, no máximo 0,2.
export const stretch = ({ speed }: Lens): { angle: number; by: number } => ({
  angle: Math.atan2(speed.y, speed.x),
  by: Math.min(0.2, Math.hypot(speed.x, speed.y) / 14000),
});
