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

// Quanto o corte em ângulo cresce por px de folga para o anel ficar paralelo a ele.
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

export type CursorKind = "none" | "link" | "gem" | "text";

// `closest` mínimo em vez de `Element`: o teste roda sem DOM.
export function cursorKind(
  el: { closest(selectors: string): unknown } | null,
): CursorKind {
  if (!el) return "none";
  if (el.closest("input, textarea, select, [contenteditable]")) return "text";
  if (el.closest("a, button, summary, label, [role=button], [role=option]")) {
    return "link";
  }
  // Só com a cena ligada: a imagem parada não responde ao arrasto.
  if (el.closest("html.gem-on [data-gem]")) return "gem";
  return "none";
}

const REST = 36;
const GEM = 72;

export const around = ({ x, y }: Point, size = REST): Box => ({
  x,
  y,
  width: size,
  height: size,
  radius: size / 2,
});

export const aroundGem = (pointer: Point): Box => around(pointer, GEM);

// Folga entre o elemento e a borda de fora do anel. Botões vizinhos ficam a 12 px.
const BOX_GAP = 5;
const TEXT_GAP = { x: 11, y: 8 };
const TEXT_RADIUS = 18;
// Quanto o anel cede na direção do ponteiro, em px.
const GIVE = 3;

// O anel em volta de um link. `corner` são os cantos de quem tem caixa visível (fundo ou
// borda): o anel fica paralelo a eles. Sem ele é texto solto, medido pelas letras.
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

// Um passo da perseguição, igual em qualquer taxa de quadros.
export function chase(from: Box, to: Box, seconds: number, speed = 17): Box {
  const k = 1 - Math.exp(-seconds * speed);
  const step = (a: number, b: number) => a + (b - a) * k;
  return {
    x: step(from.x, to.x),
    y: step(from.y, to.y),
    width: step(from.width, to.width),
    height: step(from.height, to.height),
    radius: step(from.radius, to.radius),
  };
}

export const settled = (a: Box, b: Box): boolean =>
  Math.abs(a.x - b.x) +
    Math.abs(a.y - b.y) +
    Math.abs(a.width - b.width) +
    Math.abs(a.height - b.height) +
    Math.abs(a.radius - b.radius) <
  0.2;
