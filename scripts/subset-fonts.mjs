// Gera os subconjuntos das fontes do site (npm run fonts:subset). Roda à mão, só quando
// mudar caractere, peso ou a versão do Fontsource; o resultado vai para o Git em
// src/assets/fonts/ e o build não depende desta ferramenta.
// Parte do arquivo latino variável do Fontsource e corta o que o site não usa:
// - caracteres: Latim Básico, Latim-1 (acentos do PT) e Pontuação Geral, mais € ™ −;
// - eixos: cada fonte declara os seus em FONTS. Texto da Archivo: wght 400–800, wdth 100
//   (largura fixa). Nome da Archivo: wght 800 e wdth 62–125, só com as letras do nome
//   (é o eixo de largura que faz o nome esticar). JetBrains Mono: wght 400–600;
// - recursos OpenType: só os de forma (ccmp, locl, calt, kern, mark, mkmk); frações e
//   números tabulares/proporcionais (frac, numr, dnom, tnum, pnum) não são usados.
// Peso ou recurso novo no CSS: amplie aqui, rode de novo e atualize o font-weight do
// @font-face em global.css. Conferência: npm run audit:fonts (depois do build).
// docs/adr/0003-orcamento-de-performance.md
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import subsetFont from "subset-font";
// Node 24 roda o .ts direto (só sintaxe apagável).
import { NAME_FONT_TEXT } from "../src/lib/fontCoverage.ts";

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
    // Texto do site inteiro (aceita pesos de 400 a 800; largura fixa em 100).
    source:
      "@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2",
    license: "@fontsource-variable/archivo/LICENSE",
    name: "archivo",
    file: "archivo-latin-wght-400-800.woff2",
    axes: { wght: { min: 400, max: 800 }, wdth: 100 },
  },
  {
    // Só as letras do nome na home, com o eixo de largura aberto.
    source:
      "@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2",
    name: "archivo",
    file: "archivo-nome-wdth-62-125.woff2",
    axes: { wght: 800, wdth: { min: 62, max: 125 } },
    text: NAME_FONT_TEXT,
  },
  {
    source:
      "@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2",
    license: "@fontsource-variable/jetbrains-mono/LICENSE",
    name: "jetbrains-mono",
    file: "jetbrains-mono-latin-wght-400-600.woff2",
    axes: { wght: { min: 400, max: 600 } },
  },
];

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

mkdirSync(outDir, { recursive: true });
for (const font of FONTS) {
  const sourcePath = fileURLToPath(
    new URL(`node_modules/${font.source}`, root),
  );
  const source = readFileSync(sourcePath);
  const subset = await subsetFont(source, font.text ?? TEXT, {
    targetFormat: "woff2",
    keepFeatures: SHAPING,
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
