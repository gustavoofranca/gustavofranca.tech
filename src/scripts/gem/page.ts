import type { Mark, Rgb } from "./renderer";

// A página como o rubi a enxerga: o fundo de cada capítulo, as letras grandes e as capas,
// desenhados num canvas do tamanho da janela que vira textura. O texto corrido não entra
// (o rubi nunca passa por cima dele).

const toLinear = (n: number) => (n / 255) ** 2.2;

// Lê a cor já resolvida pelo navegador, no formato rgb().
export function readColor(value: string): Rgb {
  const [r = 255, g = 255, b = 255] = value.match(/[\d.]+/g)?.map(Number) ?? [];
  return [toLinear(r), toLinear(g), toLinear(b)];
}

interface Ground {
  element: Element;
  css: string;
  color: Rgb;
  // Corte nos cantos de cima, em px; nos quadros da história, nos cantos da esquerda.
  cut: number;
  aside: boolean;
}

interface Word {
  element: HTMLElement;
  text: string;
  font: string;
  spacing: string;
  color: string;
  // Só o contorno, em branco sobre preto, com margem em volta.
  outline: HTMLCanvasElement;
}

const MARGIN = 8;

// Os traços da fonte variável se cruzam por dentro: risca por fora e apaga o miolo.
function drawOutline(
  { element, text, font, spacing }: Omit<Word, "outline">,
  scale: number,
): HTMLCanvasElement {
  const box = element.getBoundingClientRect();
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil((box.width + MARGIN * 2) * scale);
  canvas.height = Math.ceil((box.height + MARGIN * 2) * scale);
  const pen = canvas.getContext("2d")!;
  pen.scale(scale, scale);
  pen.font = font;
  pen.letterSpacing = spacing;
  pen.lineJoin = "round";
  pen.strokeStyle = "#fff";
  pen.lineWidth = Math.min(4.5, Math.max(2.5, box.height * 0.014));
  const y = MARGIN + baseline(pen, text, box.height);
  pen.strokeText(text, MARGIN, y);
  pen.globalCompositeOperation = "destination-out";
  pen.fillText(text, MARGIN, y);
  pen.globalCompositeOperation = "destination-over";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

// A caixa de um elemento em linha vai do ascendente ao descendente da fonte.
function baseline(
  pen: CanvasRenderingContext2D,
  text: string,
  height: number,
): number {
  const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } =
    pen.measureText(text);
  return (height - up - down) / 2 + up;
}

// Mesmo desenho do clip-path de .chapter-ground (chapters.css).
const CUT_AT = 0.16;

export class PageView {
  readonly canvas = document.createElement("canvas");
  private readonly pen = this.canvas.getContext("2d", { alpha: false })!;
  private grounds: Ground[] = [];
  private words: Word[] = [];
  private readonly covers = [
    ...document.querySelectorAll<HTMLImageElement>("img[data-lens]"),
  ];
  private width = 1;
  private height = 1;
  private scale = 1;

  // Relê estilos: na partida e quando a janela muda de tamanho.
  measure(width: number, height: number, scale: number) {
    this.width = width;
    this.height = height;
    this.scale = scale;
    this.canvas.width = Math.round(width * scale);
    this.canvas.height = Math.round(height * scale);
    this.grounds = [...document.querySelectorAll("[data-ground]")].map(
      (element) => {
        const css = getComputedStyle(element).backgroundColor;
        const aside = element.classList.contains("story-ground");
        const edge = aside
          ? getComputedStyle(element).left
          : getComputedStyle(element.parentElement!).marginTop;
        return {
          element,
          css,
          color: readColor(css),
          cut: Math.abs(parseFloat(edge)) || 0,
          aside,
        };
      },
    );
    this.words = [
      ...document.querySelectorAll<HTMLElement>("[data-lens]:not(img)"),
    ].map((element) => {
      const style = getComputedStyle(element);
      const word = {
        element,
        text: element.textContent.trim(),
        font: `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,
        spacing: style.letterSpacing,
        color: style.color,
      };
      return {
        ...word,
        outline: drawOutline(word, Math.min(devicePixelRatio, 2)),
      };
    });
  }

  get outlines(): HTMLCanvasElement[] {
    return this.words.map((word) => word.outline);
  }

  // Onde as palavras gigantes estão agora.
  marks(): Mark[] {
    return this.words.flatMap(({ element }, word) => {
      const box = element.getBoundingClientRect();
      if (box.bottom < 0 || box.top > this.height) return [];
      if (box.right < 0 || box.left > this.width) return [];
      return {
        word,
        left: (box.left - MARGIN) / this.width,
        top: (box.top - MARGIN) / this.height,
        width: (box.width + MARGIN * 2) / this.width,
        height: (box.height + MARGIN * 2) / this.height,
      };
    });
  }

  paint() {
    const { pen, width, height } = this;
    pen.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, width, height);
    for (const { element, css, cut, aside } of this.grounds) {
      const box = element.getBoundingClientRect();
      if (box.bottom < 0 || box.top > height) continue;
      if (box.right < 0 || box.left > width) continue;
      pen.fillStyle = css;
      pen.beginPath();
      if (aside) {
        pen.moveTo(box.left + cut, box.top);
        pen.lineTo(box.right + 1, box.top);
        pen.lineTo(box.right + 1, box.bottom);
        pen.lineTo(box.left + cut, box.bottom);
        pen.lineTo(box.left, box.bottom - box.height * CUT_AT);
        pen.lineTo(box.left, box.top + box.height * CUT_AT);
        pen.fill();
        continue;
      }
      pen.moveTo(box.left, box.top + cut);
      pen.lineTo(box.left + box.width * CUT_AT, box.top);
      pen.lineTo(box.right - box.width * CUT_AT, box.top);
      pen.lineTo(box.right, box.top + cut);
      pen.lineTo(box.right, box.bottom + 1);
      pen.lineTo(box.left, box.bottom + 1);
      pen.fill();
    }
    for (const cover of this.covers) {
      const box = cover.getBoundingClientRect();
      if (box.bottom < 0 || box.top > height || !cover.complete) continue;
      if (cover.naturalWidth > 0) {
        pen.drawImage(cover, box.left, box.top, box.width, box.height);
      }
    }
    pen.textBaseline = "alphabetic";
    for (const { element, text, font, spacing, color } of this.words) {
      const box = element.getBoundingClientRect();
      if (box.bottom < 0 || box.top > height) continue;
      pen.font = font;
      pen.letterSpacing = spacing;
      pen.fillStyle = color;
      pen.fillText(text, box.left, box.top + baseline(pen, text, box.height));
    }
  }

  // Cor da página atrás de um ponto, misturando dois capítulos perto da divisa.
  groundAt(x: number, y: number, blur: number): Rgb {
    let color: Rgb = [1, 1, 1];
    for (const { element, color: next, cut, aside } of this.grounds) {
      const box = element.getBoundingClientRect();
      if (aside && (box.top > y || box.bottom < y)) continue;
      const past = aside ? x - box.left : y - box.top;
      const k = Math.max(0, Math.min(1, (past - cut / 2) / blur + 0.5));
      color = [
        color[0] + (next[0] - color[0]) * k,
        color[1] + (next[1] - color[1]) * k,
        color[2] + (next[2] - color[2]) * k,
      ];
    }
    return color;
  }
}
