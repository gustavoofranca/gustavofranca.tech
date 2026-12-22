// Auditoria da CSP no build (npm run audit:dist, depois do npm run build): passa
// src/lib/distAudit.ts em todo HTML de dist/client e falha se alguma página tiver
// script/estilo inline sem hash, style=""/on*="" ou algo ativo antes da <meta>.
// Importa o .ts direto: o Node 24 remove os tipos sozinho. docs/adr/0002-csp.md
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { auditHtml } from "../src/lib/distAudit.ts";
import { draftTexts, findDraftLeaks } from "../src/lib/drafts.ts";
import { parseFlags } from "../src/lib/flags.ts";

const root = fileURLToPath(new URL("../dist/client", import.meta.url));

function allFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? allFiles(full) : [full];
  });
}

const files = allFiles(root).filter((file) => file.endsWith(".html"));
if (files.length === 0) {
  console.error("Nenhum HTML em dist/client. Rode npm run build antes.");
  process.exit(1);
}

let failures = 0;
for (const file of files) {
  const problems = await auditHtml(readFileSync(file, "utf8"));
  const path = relative(root, file).replaceAll("\\", "/");
  for (const problem of problems) console.error(`  ${path}: ${problem}`);
  failures += problems.length;
}

if (failures > 0) {
  console.error(`\nAuditoria da CSP: ${failures} problema(s) em dist/client.`);
  process.exit(1);
}
console.log(`Auditoria da CSP: ${files.length} página(s) sem problema.`);

// Publicação com rascunhos escondidos (PUBLIC_HIDE_DRAFTS=true): nenhum TODO(gustavo)
// nem texto provisório em arquivo de texto de dist/client.
if (parseFlags(process.env).hideDrafts) {
  const content = (path) =>
    readFileSync(new URL(`../src/content/${path}`, import.meta.url), "utf8");
  const drafts = draftTexts(JSON.parse(content("about.json")));
  // Os números são curtos demais ("XX") para procurar: procura o bloco deles.
  if (/^metricsTodo:/m.test(content("projects/lumina.pt.mdx"))) {
    drafts.push('data-testid="lumina-metrics"');
  }
  let leaks = 0;
  for (const file of allFiles(root)) {
    if (!/\.(html|js|json|xml|txt|svg|css)$/.test(file)) continue;
    const path = relative(root, file).replaceAll("\\", "/");
    for (const draft of findDraftLeaks(readFileSync(file, "utf8"), drafts)) {
      console.error(`  ${path}: rascunho publicado: ${draft}`);
      leaks += 1;
    }
  }
  if (leaks > 0) {
    console.error(`\nRascunhos: ${leaks} vazamento(s) em dist/client.`);
    process.exit(1);
  }
  console.log("Rascunhos: nenhum em dist/client.");
}
