// Gancho `prebuild`: lista os TODO(gustavo) que sobraram em src/content. Com
// CONTENT_STRICT=true (build de produção) qualquer pendência falha o build (menos as
// escondidas por PUBLIC_HIDE_DRAFTS).
// Importa o .ts direto: o Node 24 remove os tipos sozinho, então a regex
// de src/lib/contentTodos.ts continua sendo a única.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { findPendingTodos } from "../src/lib/contentTodos.ts";
import { isHideableTodo } from "../src/lib/drafts.ts";
import { parseFlags } from "../src/lib/flags.ts";

// fileURLToPath decodifica %20 e trata a letra do drive no Windows.
const rootPath = fileURLToPath(new URL("../src/content", import.meta.url));

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

const files = walk(rootPath).map((file) => ({
  path: relative(process.cwd(), file).replaceAll("\\", "/"),
  text: readFileSync(file, "utf8"),
}));

const pending = findPendingTodos(files);
const strict = process.env.CONTENT_STRICT === "true";
// Com PUBLIC_HIDE_DRAFTS=true o bloco do campo *Todo não é renderizado: essas
// pendências só avisam. As outras apareceriam no site e continuam falhando.
const { hideDrafts } = parseFlags(process.env);
const lines = new Map(files.map(({ path, text }) => [path, text.split("\n")]));
const blocking = pending.filter(
  ({ path, line }) =>
    !hideDrafts || !isHideableTodo(path, lines.get(path)?.[line - 1] ?? ""),
);

for (const { path, line, note } of pending) {
  console.log(`  ${path}:${line}  TODO(gustavo): ${note}`);
}

if (pending.length === 0) {
  console.log("Conteúdo sem TODO(gustavo) pendente.");
} else if (strict && blocking.length > 0) {
  console.error(
    `\nCONTENT_STRICT=true: ${blocking.length} pendência(s) de TODO(gustavo). Build interrompido.`,
  );
  process.exit(1);
} else if (hideDrafts) {
  console.warn(
    `\nAviso: ${pending.length} pendência(s) de TODO(gustavo), com os blocos escondidos no build.`,
  );
} else {
  console.warn(
    `\nAviso: ${pending.length} pendência(s) de TODO(gustavo). O build de produção (CONTENT_STRICT=true) falha enquanto houver.`,
  );
}
