// Contas do movimento (capítulos, seções presas e cursor), sem DOM: o motor e os testes usam as mesmas.

export type Chapter = "paper" | "ink" | "accent" | "surface-2";
export type CursorTarget = "cover" | "link" | "big" | "none";

interface Point {
  x: number;
  y: number;
}

interface Size {
  width: number;
  height: number;
}

type Rect = Size & { left: number; top: number };

const PAPER = "#FFFFFF";
const INK = "#000000";
const ACCENT = "#D00C50";

// Prender uma seção mais alta que a tela esconderia o fim dela.
export function shouldPin(
  contentHeight: number,
  viewportHeight: number,
  viewportWidth: number,
  { mobileOk = false }: { mobileOk?: boolean } = {},
): boolean {
  return contentHeight <= viewportHeight && (viewportWidth >= 768 || mobileOk);
}

const PALETTES = {
  paper: { bg: PAPER, fg: INK, cursorFill: ACCENT, cursorRing: PAPER },
  ink: { bg: INK, fg: PAPER, cursorFill: ACCENT, cursorRing: PAPER },
  accent: { bg: ACCENT, fg: PAPER, cursorFill: PAPER, cursorRing: ACCENT },
  "surface-2": {
    bg: "#F1F0EE",
    fg: INK,
    cursorFill: ACCENT,
    cursorRing: PAPER,
  },
} as const;

export function chapterPalette(bg: Chapter): {
  bg: string;
  fg: string;
  cursorFill: string;
  cursorRing: string;
} {
  return { ...PALETTES[bg] };
}

// `closest` mínimo em vez de `Element`: o teste roda sem DOM.
export function cursorTarget(
  el: { closest(selectors: string): unknown } | null,
): CursorTarget {
  if (!el) return "none";
  if (el.closest('[data-cursor="cover"]')) return "cover";
  if (el.closest("a, button, [role=button]")) return "link";
  if (el.closest('h1, h2, [data-cursor="big"]')) return "big";
  return "none";
}

const circle = (size: number, core: number) => ({
  width: size,
  height: size,
  borderRadius: size / 2,
  core,
});

// `core` é a escala do ponto central. Link sem medida fica no repouso.
export function cursorShape(
  target: CursorTarget,
  rect?: Size,
): Size & { borderRadius: number; core: number } {
  if (target === "cover") return circle(88, 9);
  if (target === "big") return circle(76, 1);
  if (target === "link" && rect) {
    const height = rect.height + 12;
    return {
      width: rect.width + 20,
      height,
      borderRadius: height / 2,
      core: 0.6,
    };
  }
  return circle(34, 1);
}

// Seleção invertida: texto preto vira branco sobre rubi; texto claro vira preto sobre branco.
export function selectionColors(fg: string): { bg: string; fg: string } {
  return fg === INK ? { bg: ACCENT, fg: PAPER } : { bg: PAPER, fg: INK };
}

// Onde o anel fica sobre um link: no centro dele, puxado um pouco para o ponteiro.
export function magnet(pointer: Point, rect: Rect, strength = 0.12): Point {
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  return {
    x: x + (pointer.x - x) * strength,
    y: y + (pointer.y - y) * strength,
  };
}

// Número de um texto como "441" ou "3,5 ms", para o contador: o valor e como escrever um
// intermediário com o mesmo separador decimal, casas e sufixo.
export function parseCount(
  text: string,
): { value: number; format: (n: number) => string } | null {
  const match = /^(\D*)(\d+(?:([.,])(\d+))?)(.*)$/.exec(text);
  if (!match) return null;
  const [, prefix = "", number = "", separator, decimals = "", suffix = ""] =
    match;
  return {
    value: Number(number.replace(",", ".")),
    format: (n) =>
      prefix +
      n.toFixed(decimals.length).replace(".", separator ?? ".") +
      suffix,
  };
}
