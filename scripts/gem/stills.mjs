// Gera as imagens paradas do rubi (npm run stills) em src/assets/gem. Rode depois de mudar
// o motor, a lapidação ou uma cor; o resultado vai para o Git e o build não depende desta
// ferramenta. Precisa de uma placa de vídeo que o Chrome use.
import { mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { rolldown } from "rolldown";
import sharp from "sharp";

const root = fileURLToPath(new URL("../../", import.meta.url));
const out = `${root}src/assets/gem/`;
const css = readFileSync(`${root}src/styles/tokens.css`, "utf8");
const token = (name) => {
  const color = css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, "i"))?.[1];
  if (!color) throw new Error(`Token --${name} não encontrado em tokens.css`);
  return color;
};
const ruby = token("ruby");
const linear = (hex) =>
  [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);

const HEIGHT = 1300;
const WIDTH = Math.round((HEIGHT * 0.8) / 1.06);
const STILLS = {
  claro: {
    ground: "#ffffff",
    letters: "#000000",
    night: 0,
    deep: 0,
    caustic: 1.5,
    glow: 0.03,
    cut: 1,
    pose: [-0.28, 0.34, 0.24],
  },
  escuro: {
    ground: "#000000",
    letters: "#ffffff",
    night: 1,
    deep: 0,
    caustic: 7,
    glow: 0.13,
    cut: 1,
    pose: [-0.25, 0.42, 0.35],
  },
  rubi: {
    ground: ruby,
    letters: ruby,
    night: 0.8,
    deep: 1,
    caustic: 4,
    glow: 0.08,
    cut: 1,
    pose: [-0.25, -0.35, -0.3],
  },
  // As duas etapas da história (StoryChapter.astro).
  bruta: {
    ground: ruby,
    letters: ruby,
    night: 0.8,
    deep: 1,
    caustic: 4,
    glow: 0.08,
    cut: 0,
    pose: [-0.28, 0.34, 0.24],
  },
  corte: {
    ground: "#ffffff",
    letters: "#ffffff",
    night: 0,
    deep: 0,
    caustic: 1.5,
    glow: 0.03,
    cut: 0.5,
    pose: [-0.28, 0.34, 0.24],
  },
};
// Só estas, se vierem no comando: npm run stills -- bruta corte
const only = process.argv.slice(2);

mkdirSync(out, { recursive: true });
const bundle = await rolldown({
  input: `${root}scripts/gem/stills.ts`,
  // O boneco só entra com a página: aqui ele nem é chamado.
  external: /figure\/cast/,
});
const { output } = await bundle.generate({ format: "iife", name: "stills" });
const browser = await chromium.launch({
  channel: "chromium",
  args: ["--enable-gpu", "--ignore-gpu-blocklist"],
});
try {
  const page = await browser.newPage({
    viewport: { width: WIDTH, height: HEIGHT },
  });
  await page.setContent("<body style='margin:0'></body>");
  await page.addScriptTag({ content: output[0].code });
  for (const [name, still] of Object.entries(STILLS)) {
    if (only.length > 0 && !only.includes(name)) continue;
    const drawn = await page.evaluate((s) => window.drawStill(s), {
      ...still,
      linear: linear(still.ground),
      width: WIDTH,
      height: HEIGHT,
    });
    if (!drawn) throw new Error("Este navegador não abriu o WebGL2.");
    const shot = await page.screenshot({ omitBackground: true });
    const { size } = await sharp(shot)
      .webp({ quality: 88, alphaQuality: 90 })
      .toFile(`${out}${name}.webp`);
    console.log(`${name}: ${WIDTH}x${HEIGHT}, ${(size / 1024).toFixed(0)} KB`);
  }
} finally {
  await browser.close();
}
