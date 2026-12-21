// Captura as telas públicas do Conexão Metodista (390x844, 2x, modo claro).
// Só visitante: sem login, sem formulário; o único clique é no botão de tema.
import { chromium } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const saida = join(
  dirname(fileURLToPath(import.meta.url)),
  "assets",
  "conexao",
);
const base = "https://www.conexaometodista.com.br";
const telas = [
  ["inicio", "/"],
  ["login", "/login"],
];

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  colorScheme: "light",
  serviceWorkers: "block",
});
const page = await ctx.newPage();
for (const [nome, caminho] of telas) {
  await page.goto(base + caminho, { waitUntil: "networkidle" });
  const claro = page.getByRole("button", { name: /ativar modo claro/i });
  if (await claro.count()) await claro.first().click();
  await page.waitForTimeout(4000);
  // Sem dados (o sandbox não alcança o Supabase), os blocos de carregamento ficam
  // eternos: some só com o placeholder vazio, sem inventar conteúdo.
  await page.addStyleTag({ content: ".animate-pulse{display:none!important}" });
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(saida, `${nome}.png`) });
  console.log("ok", nome);
}
await browser.close();
