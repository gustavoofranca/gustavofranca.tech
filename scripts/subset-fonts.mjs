// Gera os subconjuntos das fontes do site (npm run fonts:subset). Roda à mão, só quando
// mudar caractere, peso ou a versão do Fontsource; o resultado vai para o Git em
// src/assets/fonts/ e o build não depende desta ferramenta.
// Parte do arquivo latino variável do Fontsource e corta o que o site não usa:
// - caracteres: Latim Básico, Latim-1 (acentos do PT) e Pontuação Geral, mais € ™ −;
// - eixos: cada fonte declara os seus em FONTS (Geologica: wght 400–800,
//   com os cortes no máximo e fixos; JetBrains Mono:
//   wght 400–600);
// - recursos OpenType: só os de forma (ccmp, locl, calt, kern, mark, mkmk); frações e
//   números tabulares/proporcionais (frac, numr, dnom, tnum, pnum) não são usados.
// Peso ou recurso novo no CSS: amplie aqui, rode de novo e atualize o font-weight do
// @font-face em global.css. Conferência: npm run audit:fonts (depois do build).
// docs/adr/0003-orcamento-de-performance.md
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import subsetFont from "subset-font";

const root = new URL("../", import.meta.url);
const outDir = fileURLToPath(new URL("src/assets/fonts/", root));

function range(first, last) {
  return Array.from({ length: last - first + 1 }, (_, i) =>
    String.fromCodePoint(first + i),
  ).join("");
}

const TEXT =
  range(0x20, 0x7e) + // Latim Básico (sem controles)
  range(0xa0, 0xff) + // Latim-1: acentos do português, ©, ·, «»
  range(0x2000, 0x206f) + // Pontuação Geral: – — ‘ ’ “ ” • … (o que a fonte tiver)
  "€™−"; // € ™ −

const SHAPING = ["ccmp", "locl", "calt", "kern", "mark", "mkmk"];

const FONTS = [
  {
    // O site inteiro: texto e títulos, pesos de 400 a 800.
    // SHRP é o eixo que corta as pontas das letras em ângulo, como as facetas do rubi.
    source:
      "@fontsource-variable/geologica/files/geologica-latin-full-normal.woff2",
    license: "@fontsource-variable/geologica/LICENSE",
    name: "geologica",
    file: "geologica-latin-wght-400-800.woff2",
    axes: { wght: { min: 400, max: 800 }, SHRP: 100, CRSV: 0, slnt: 0 },
  },
  // Imagem de compartilhamento (src/lib/og.ts): o satori não lê WOFF2 nem fonte variável.
  // Só o build usa; o navegador nunca baixa estes dois.
  ...[500, 800].map((wght) => ({
    source:
      "@fontsource-variable/geologica/files/geologica-latin-full-normal.woff2",
    file: `geologica-og-${wght}.ttf`,
    format: "truetype",
    axes: { wght, SHRP: 100, CRSV: 0, slnt: 0 },
  })),
  {
    source:
      "@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2",
    license: "@fontsource-variable/jetbrains-mono/LICENSE",
    name: "jetbrains-mono",
    file: "jetbrains-mono-latin-wght-400-600.woff2",
    axes: { wght: { min: 400, max: 600 } },
    // Sem calt: as ligaduras de código (=> vira seta) pesavam metade do arquivo.
    features: ["ccmp", "locl", "mark", "mkmk"],
  },
];

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

mkdirSync(outDir, { recursive: true });
for (const font of FONTS) {
  const sourcePath = fileURLToPath(
    new URL(`node_modules/${font.source}`, root),
  );
  const source = readFileSync(sourcePath);
  const subset = await subsetFont(source, TEXT, {
    targetFormat: font.format ?? "woff2",
    keepFeatures: font.features ?? SHAPING,
    variationAxes: font.axes,
  });
  const file = font.file;
  writeFileSync(`${outDir}${file}`, subset);
  // OFL 1.1: a licença acompanha a fonte modificada. Nenhuma das duas declara
  // Reserved Font Name, então o nome da família pode continuar o mesmo.
  if (font.license) {
    copyFileSync(
      fileURLToPath(new URL(`node_modules/${font.license}`, root)),
      `${outDir}OFL-${font.name}.txt`,
    );
  }
  console.log(`${file}: ${kb(source.length)} -> ${kb(subset.length)}`);
}
