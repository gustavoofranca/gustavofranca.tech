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
  // Só com o carrossel em WebGL: na lista achatada a capa não tem clique.
  if (el.closest('[data-carousel-state="on"] [data-cursor="cover"]')) {
    return "cover";
  }
  if (el.closest("a, button, [role=button]")) return "link";
  if (el.closest('h1, h2, [data-cursor="big"]')) return "big";
  return "none";
}

interface Shape extends Size {
  borderRadius: number;
}

const circle = (size: number): Shape => ({
  width: size,
  height: size,
  borderRadius: size / 2,
});

// O que o anel contorna. `corner` é o raio dos cantos de quem tem caixa visível (fundo ou
// borda); sem ele é texto solto, medido pelas letras.
export type Outline = Size & { corner?: number };

// Distância do elemento à borda de fora do anel. Na caixa: 2 px de borda branca, 1,5 de
// rubi e 2,5 de respiro; os botões vizinhos ficam a 8 px, então o anel nunca os cobre.
const BOX_GAP = 6;
// No texto, 12 mais os 3 px do ímã: menos que os 16 px entre os links do rodapé.
const TEXT_GAP = { x: 12, y: 9 };
const TEXT_RADIUS = 24;

// Anel e ponto central (`core`), em px. Na caixa o anel repete os cantos (reto continua
// reto, redondo fica concêntrico); no texto é uma pílula, com o raio limitado para título
// grande não virar uma cápsula enorme. O ponto vira a borda colada por dentro (os 4 px
// são as duas bordas brancas de 2 px). Link sem medida fica no repouso.
export function cursorShape(
  target: CursorTarget,
  outline?: Outline,
): Shape & { core: Shape } {
  if (target === "cover") return { ...circle(88), core: circle(72) };
  if (target === "big") return { ...circle(76), core: circle(8) };
  if (target === "link" && outline) {
    const { corner } = outline;
    const gap = corner === undefined ? TEXT_GAP : { x: BOX_GAP, y: BOX_GAP };
    const width = outline.width + 2 * gap.x;
    const height = outline.height + 2 * gap.y;
    const wanted =
      corner === undefined ? TEXT_RADIUS : corner && corner + BOX_GAP;
    const borderRadius = Math.min(wanted, height / 2, width / 2);
    return {
      width,
      height,
      borderRadius,
      core: {
        width: width - 4,
        height: height - 4,
        borderRadius: Math.max(borderRadius - 2, 0),
      },
    };
  }
  return { ...circle(34), core: circle(8) };
}

// Seleção invertida: texto preto vira branco sobre rubi; texto claro vira preto sobre branco.
export function selectionColors(fg: string): { bg: string; fg: string } {
  return fg === INK ? { bg: ACCENT, fg: PAPER } : { bg: PAPER, fg: INK };
}

// Onde o anel fica sobre um link de texto: no centro dele, puxado um pouco para o ponteiro.
// O limite `max` (px) impede que a borda encoste nas letras em links largos.
export function magnet(
  pointer: Point,
  rect: Rect,
  strength = 0.12,
  max = 3,
): Point {
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const pull = (distance: number) =>
    Math.max(-max, Math.min(max, distance * strength));
  return { x: x + pull(pointer.x - x), y: y + pull(pointer.y - y) };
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

// Lugar de leitura: o capítulo sob a linha (o cabeçalho) e o topo dele na janela.
export type ReadingAnchor = { index: number; top: number };

export function readingAnchor(
  tops: number[],
  line: number,
): ReadingAnchor | null {
  const index = tops.findLastIndex((top) => top <= line);
  return index < 0 ? null : { index, top: tops[index]! };
}

function parseAnchor(raw: string | null, count: number): ReadingAnchor | null {
  try {
    const value = JSON.parse(raw ?? "null") as Partial<ReadingAnchor> | null;
    const { index, top } = value ?? {};
    if (typeof index !== "number" || typeof top !== "number") return null;
    return index >= 0 && index < count ? { index, top } : null;
  } catch {
    return null;
  }
}

// Onde o visitante deve ficar quando as seções presas entram. Ao recarregar ou voltar, o
// navegador restaura a rolagem num layout ainda sem elas (e cada um de um jeito: por
// pixel ou por elemento), então vale o lugar guardado na saída; se ele já mexeu, ou é
// visita nova, vale o que está na tela.
export function pickAnchor(state: {
  visible: ReadingAnchor | null;
  saved: string | null;
  navigation: string | undefined;
  moved: boolean;
  scrollY: number;
  count: number;
}): ReadingAnchor | null {
  if (state.scrollY <= 0) return null;
  const restored =
    state.navigation === "reload" || state.navigation === "back_forward";
  const saved =
    restored && !state.moved ? parseAnchor(state.saved, state.count) : null;
  return saved ?? state.visible;
}
