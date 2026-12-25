// Gera a imagem parada do boneco acenando (src/assets/figure/aceno.webp), que aparece no
// fim da home até o 3D ligar, com movimento reduzido e sem WebGL. Fotografa o próprio site:
//   npm run dev -- --port 4325
//   node scripts/figure/still.mjs http://127.0.0.1:4325
// Rode depois de mudar o boneco ou o aceno. Precisa de placa de vídeo.
import { chromium } from "@playwright/test";
import sharp from "sharp";

const [site = "http://127.0.0.1:4321"] = process.argv.slice(2);
const OUT = "src/assets/figure/aceno.webp";
// Folga em volta do corpo, em alturas dele; ContactChapter.astro usa os mesmos números.
const ROOM = { left: 0.32, right: 0.38, top: 0.08, bottom: 0.04 };

const browser = await chromium.launch({
  args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 890, height: 1300 },
    deviceScaleFactor: 2,
  });
  // Sem o rubi do capítulo: a imagem é só ele.
  await page.addInitScript(() =>
    document.addEventListener("DOMContentLoaded", () =>
      document
        .querySelector("[data-figure]")
        .parentElement.querySelector("[data-gem]")
        .remove(),
    ),
  );
  await page.goto(site);
  await page.waitForSelector("html.gem-on", { state: "attached" });
  const see = () =>
    page.evaluate(() => {
      const box = document.querySelector("[data-figure]");
      const top = box.getBoundingClientRect().top + scrollY - 300;
      scrollTo({ top, behavior: "instant" });
      const { x, y, height } = box.getBoundingClientRect();
      return { x, y, height };
    });
  await see();
  await page.waitForSelector("html.figure-on", { state: "attached" });
  await page.addStyleTag({
    content: `html, body { background: none !important }
      body * { visibility: hidden !important }
      .gem-canvas { visibility: visible !important }`,
  });
  const { x, y, height } = await see();
  await page.waitForTimeout(300);
  const shot = await page.screenshot({
    omitBackground: true,
    clip: {
      x: x - ROOM.left * height,
      y: y - ROOM.top * height,
      width: (ROOM.left + ROOM.right) * height,
      height: (1 + ROOM.top + ROOM.bottom) * height,
    },
  });
  const { width, size } = await sharp(shot)
    .resize({ width: 840 })
    .webp({ quality: 86, alphaQuality: 90 })
    .toFile(OUT);
  console.log(`${OUT}: ${width} px, ${(size / 1024).toFixed(0)} KB`);
} finally {
  await browser.close();
}
