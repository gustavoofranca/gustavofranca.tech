// Gera as imagens paradas das esculturas (npm run stills) em src/assets/scene. Rode depois
// de mudar o motor, uma escultura ou uma cor de peça; o resultado vai para o Git e o build
// não depende desta ferramenta. Precisa de uma placa de vídeo que o Chrome use.
import { mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { rolldown } from "rolldown";
import sharp from "sharp";

const root = fileURLToPath(new URL("../../", import.meta.url));
const out = `${root}src/assets/scene/`;

// As cores vêm dos tokens, como no site.
const css = readFileSync(`${root}src/styles/tokens.css`, "utf8");
const token = (name) => {
  const hex = css.match(new RegExp(`--${name}:\\s*#([0-9a-f]{6})`, "i"))?.[1];
  if (!hex) throw new Error(`Token --${name} não encontrado em tokens.css`);
  return [0, 2, 4].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
};
const tones = Object.fromEntries(
  ["ruby", "deep", "ink", "paper", "stone"].map((t) => [
    t,
    token(`piece-${t}`),
  ]),
);
const paper = [1, 1, 1];
const ink = [0, 0, 0];
const ruby = token("ruby");
const surface = token("surface-2");

const STILLS = [
  { file: "letras-gustavo", scene: "letras", word: "GUSTAVO", ground: paper },
  {
    file: "letras-gustavo-alto",
    scene: "letras",
    word: "GUSTAVO",
    ground: paper,
    tall: true,
    width: 800,
  },
  {
    file: "letras-oi",
    scene: "letras",
    word: "OI!",
    tone: "paper",
    ground: ruby,
  },
  {
    file: "letras-hi",
    scene: "letras",
    word: "HI!",
    tone: "paper",
    ground: ruby,
  },
  {
    file: "letras-404",
    scene: "letras",
    word: "404",
    tone: "paper",
    ground: ruby,
  },
  { file: "robo", scene: "robo", ground: ruby },
  { file: "lumina", scene: "lumina", ground: ink },
  {
    file: "conexao-metodista",
    scene: "conexao-metodista",
    ground: paper,
    scroll: 0.6,
  },
  { file: "checkpoint", scene: "checkpoint", ground: ruby },
  {
    file: "restaurant-management",
    scene: "restaurant-management",
    ground: surface,
  },
  { file: "prime-edu", scene: "prime-edu", ground: paper, scroll: 0.55 },
  { file: "camadas", scene: "camadas", ground: ink, step: 2, steps: 6 },
  { file: "escada", scene: "escada", ground: paper, step: 4, steps: 5 },
];

mkdirSync(out, { recursive: true });
const bundle = await rolldown({ input: `${root}scripts/scene/stills.ts` });
const { output } = await bundle.generate({ format: "iife", name: "stills" });
const browser = await chromium.launch({
  channel: "chromium",
  args: ["--enable-gpu", "--ignore-gpu-blocklist"],
});
try {
  const page = await browser.newPage();
  await page.setContent("<body style='margin:0'></body>");
  await page.addScriptTag({ content: output[0].code });
  for (const { file, scene, ground, width = 1200, ...moment } of STILLS) {
    const still = {
      scene,
      ground,
      tones,
      width,
      moment: {
        scroll: 0.5,
        time: 1,
        lookX: 0,
        lookY: 0,
        step: 0,
        steps: 1,
        tall: false,
        word: "",
        tone: "ruby",
        ...moment,
      },
    };
    await page.setViewportSize({ width: 1700, height: 1900 });
    const view = await page.evaluate((s) => window.drawStill(s), still);
    if (!view) throw new Error("Este navegador não abriu o WebGL2.");
    const shot = await page.screenshot({
      omitBackground: true,
      clip: { x: 0, y: 0, ...view },
    });
    const { size } = await sharp(shot)
      .webp({ quality: 90, alphaQuality: 90 })
      .toFile(`${out}${file}.webp`);
    console.log(
      `${file}: ${view.width}x${view.height}, ${(size / 1024).toFixed(0)} KB`,
    );
  }
} finally {
  await browser.close();
}
