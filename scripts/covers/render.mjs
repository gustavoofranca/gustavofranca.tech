// Gera as capas dos projetos: npm run covers [nome ...]
// Lê scripts/covers/<projeto>.html e grava src/assets/projects/<projeto>/cover.png (1440x900).
// Capa com foto sai em JPEG: em PNG passaria de 1 MB no repositório.
import { chromium } from "@playwright/test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";

const aqui = dirname(fileURLToPath(import.meta.url));
const projetos = [
  "conexao-metodista",
  "checkpoint",
  "restaurant-management",
  "prime-edu",
];
const comFoto = new Set(["restaurant-management"]);
const alvo = process.argv.slice(2);
const lista = alvo.length ? alvo : projetos;

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
});
for (const nome of lista) {
  await page.goto(pathToFileURL(join(aqui, `${nome}.html`)).href);
  await page.evaluate(() => document.fonts.ready);
  const saida = join(
    aqui,
    "..",
    "..",
    "src",
    "assets",
    "projects",
    nome,
    comFoto.has(nome) ? "cover.jpg" : "cover.png",
  );
  await page.screenshot(
    comFoto.has(nome)
      ? { path: saida, type: "jpeg", quality: 90 }
      : { path: saida, type: "png" },
  );
  console.log("ok", nome);
}
await browser.close();
