// Capa desenhada para o projeto sem imagem (ou cuja imagem não baixou): fundo rubi, o
// nome em letras enormes embaixo e a stack no alto. Vira textura do carrossel.
// Medidas do protótipo aprovado; só o ajuste de altura para título muito longo é novo.
const WIDTH = 1440;
const HEIGHT = 900;
const MARGIN = 72;
const FAMILY = '"Archivo Variable", "Archivo Fallback", sans-serif';

export function drawCover(
  title: string,
  tech: string,
  accent: string,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle =
    getComputedStyle(document.documentElement)
      .getPropertyValue("--on-accent")
      .trim() || "white";
  ctx.textBaseline = "alphabetic";

  // Uma palavra por linha, a mais larga ocupa a coluna inteira; a pilha cresce para cima.
  const words = title.split(/\s+/).filter(Boolean);
  if (words.length === 0) words.push(title);
  ctx.font = `800 100px ${FAMILY}`;
  const widest = Math.max(...words.map((w) => ctx.measureText(w).width), 1);
  const maxByWidth = ((WIDTH - 2 * MARGIN) / widest) * 100;
  // Não deixa a pilha subir até a linha da stack (y 150), seja qual for o título.
  const maxByHeight = (830 - 150) / ((words.length - 1) * 0.9 + 0.75);
  const size = Math.min(maxByWidth, maxByHeight, words.length > 1 ? 400 : 420);
  ctx.font = `800 ${size}px ${FAMILY}`;
  words.forEach((word, i) => {
    ctx.fillText(word, MARGIN, 830 - (words.length - 1 - i) * size * 0.9);
  });

  ctx.font = `500 40px ${FAMILY}`;
  const techWidth = ctx.measureText(tech).width;
  const room = WIDTH - 2 * MARGIN;
  if (techWidth > room) ctx.font = `500 ${(40 * room) / techWidth}px ${FAMILY}`;
  ctx.fillText(tech, MARGIN + 6, 110);
  return canvas;
}
