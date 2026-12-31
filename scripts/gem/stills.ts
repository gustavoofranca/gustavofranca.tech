// Roda dentro do navegador (scripts/gem/stills.mjs): desenha o rubi parado com o mesmo motor
// do site, na pose e na luz do primeiro quadro.
import { OUTLINE } from "../../src/scripts/gem/cut";
import { REST_LIGHT } from "../../src/scripts/gem/director";
import { turned } from "../../src/scripts/gem/math";
import { createGem, type Rgb } from "../../src/scripts/gem/renderer";

export interface Still {
  ground: string;
  linear: Rgb;
  letters: string;
  night: number;
  deep: number;
  caustic: number;
  glow: number;
  cut: number;
  pose: [number, number, number];
  width: number;
  height: number;
}

declare global {
  interface Window {
    drawStill(still: Still): Promise<boolean>;
  }
}

window.drawStill = async (still) => {
  document.querySelector("canvas")?.remove();
  const { width, height } = still;
  const canvas = document.createElement("canvas");
  canvas.style.cssText = `display:block;width:${width}px;height:${height}px`;
  document.body.append(canvas);
  const gem = await createGem(canvas, {
    outline: OUTLINE,
    bounces: 6,
    photons: 400_000,
  });
  if (!gem) return false;
  if (still.cut < 1) await gem.rough;
  gem.resize(width, height, 2);
  // Atrás da pedra, faixas no lugar das letras do nome.
  const page = document.createElement("canvas");
  page.width = width;
  page.height = height;
  const pen = page.getContext("2d")!;
  pen.fillStyle = still.ground;
  pen.fillRect(0, 0, width, height);
  pen.fillStyle = still.letters;
  for (const x of [0.2, 0.36, 0.43, 0.58, 0.74]) {
    pen.fillRect(width * x, height * 0.2, width * 0.075, height * 0.26);
    pen.fillRect(
      width * (x + 0.05),
      height * 0.54,
      width * 0.075,
      height * 0.26,
    );
  }
  gem.page(page);
  const shot = {
    x: 0,
    y: 0,
    z: 0,
    // A pedra ocupa a caixa; em volta, 60% de folga de cada lado (.gem-still).
    size: 2 / (2 * OUTLINE.height * 2.2),
    turn: turned(...still.pose),
    light: REST_LIGHT,
    ground: still.linear,
    night: still.night,
    deep: still.deep,
    shadow: 0.42,
    caustic: still.caustic,
    glow: still.glow,
    cut: still.cut,
    fade: 1,
  };
  for (let still = 0; still < 48; still += 1) gem.draw({ ...shot, still });
  return true;
};
