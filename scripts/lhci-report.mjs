// Publica no CI, como anotação, o que o Lighthouse reprovou e o LCP de cada execução.
// O log do GitHub Actions só abre para quem está logado; a anotação aparece no PR.
import { existsSync, readdirSync, readFileSync } from "node:fs";

const DIR = ".lighthouseci";
const read = (file) => JSON.parse(readFileSync(`${DIR}/${file}`, "utf8"));
const path = (url) => new URL(url).pathname;

const files = existsSync(DIR) ? readdirSync(DIR) : [];
const failed = files.includes("assertion-results.json")
  ? read("assertion-results.json").filter((result) => !result.passed)
  : [];
const reports = files.filter((file) => /^lhr-.*\.json$/.test(file)).map(read);

const lines = [
  ...failed.map(
    ({ url, auditProperty, auditId, name, actual, operator, expected }) =>
      `${path(url)} ${auditProperty ?? auditId} (${name}): ${actual}, esperado ${operator} ${expected}`,
  ),
  ...reports.map(
    ({ finalDisplayedUrl, audits, categories }) =>
      `${path(finalDisplayedUrl)}: LCP ${Math.round(audits["largest-contentful-paint"].numericValue)} ms, Performance ${categories.performance.score}`,
  ),
  reports[0]?.environment.hostUserAgent ?? "Nenhum relatório do Lighthouse.",
  // Sem relatório, o motivo só está na saída do comando.
  ...(reports.length === 0 && existsSync("lhci.log")
    ? readFileSync("lhci.log", "utf8").trim().split("\n").slice(-25)
    : []),
];
// %0A é a quebra de linha dos comandos de workflow do GitHub Actions.
console.log(`::error title=Lighthouse::${lines.join("%0A")}`);
