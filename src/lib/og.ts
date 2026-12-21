import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createElement, type ReactNode } from "react";
import type { Locale } from "@/i18n/locales";
import { routePath, type RouteKey } from "@/lib/routes";
import { SITE_URL } from "@/lib/site";

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

// `/og/<idioma>/<rota>.png`, onde <rota> é o caminho da página sem o prefixo do
// idioma ("projetos/lumina"). A home vira "home": nenhuma rota usa esse nome.
export function ogPathFor(
  locale: Locale,
  key: RouteKey,
  slug?: string,
): string {
  const page = routePath(key, locale, slug);
  const route =
    key === "home" ? "home" : page.replace(/^\/en(?=\/)/, "").slice(1);
  return `/og/${locale}/${route}.png`;
}

// Espelho de src/styles/tokens.css. O satori desenha uma imagem e não enxerga variáveis
// CSS, então aqui os valores são literais. Mudou o token, mude aqui.
const COLOR = {
  bg: "#ffffff",
  fg: "#000000",
  muted: "#55555c",
  accent: "#d00c50",
  onAccent: "#ffffff",
} as const;

const SANS = "Archivo";

// O satori lê TTF, OTF e WOFF, mas não WOFF2 nem fonte variável. As fontes vêm do pacote
// estático (`@fontsource/archivo`), no subconjunto latino (cobre os acentos do português).
const FONT_FILES = [
  {
    name: SANS,
    weight: 400,
    file: "@fontsource/archivo/files/archivo-latin-400-normal.woff",
  },
  {
    name: SANS,
    weight: 800,
    file: "@fontsource/archivo/files/archivo-latin-800-normal.woff",
  },
] as const;

type Font = { name: string; data: Buffer; weight: 400 | 800; style: "normal" };

// Lidas uma vez por processo: o build gera dezenas de imagens com as mesmas fontes.
let fonts: Promise<Font[]> | undefined;

function loadFonts(): Promise<Font[]> {
  fonts ??= Promise.all(
    FONT_FILES.map(async ({ name, weight, file }) => ({
      name,
      weight,
      style: "normal" as const,
      data: await readFile(join(process.cwd(), "node_modules", file)),
    })),
  );
  return fonts;
}

export type OgInput = {
  title: string;
  subtitle: string;
  tags: readonly string[];
};

const el = (
  type: string,
  style: Record<string, string | number>,
  ...children: ReactNode[]
) => createElement(type, { style }, ...children);

// Títulos longos descem de tamanho antes de cortar; o corte (lineClamp) é a rede de
// segurança para o que ainda não couber.
function titleSize(title: string): number {
  if (title.length <= 28) return 96;
  if (title.length <= 48) return 76;
  return 58;
}

function card({ title, subtitle, tags }: OgInput) {
  return el(
    "div",
    {
      display: "flex",
      flexDirection: "column",
      width: OG_WIDTH,
      height: OG_HEIGHT,
      backgroundColor: COLOR.bg,
      color: COLOR.fg,
      fontFamily: SANS,
    },
    el(
      "div",
      {
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        flexGrow: 1,
        boxSizing: "border-box",
        padding: "56px 72px 40px",
      },
      el(
        "div",
        { fontSize: 32, fontWeight: 800, letterSpacing: -1 },
        "Gustavo França",
      ),
      el(
        "div",
        { display: "flex", flexDirection: "column" },
        el(
          "div",
          {
            fontSize: titleSize(title),
            fontWeight: 800,
            lineHeight: 1,
            letterSpacing: -3,
            lineClamp: 2,
          },
          title,
        ),
        el(
          "div",
          {
            marginTop: 24,
            fontSize: 32,
            lineHeight: 1.35,
            color: COLOR.muted,
            lineClamp: 3,
          },
          subtitle,
        ),
      ),
    ),
    // Faixa rubi: as tecnologias e o endereço, em branco sobre o rubi.
    el(
      "div",
      {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        height: 104,
        padding: "0 72px",
        backgroundColor: COLOR.accent,
        color: COLOR.onAccent,
        fontSize: 28,
        fontWeight: 800,
      },
      el(
        "div",
        { display: "flex", maxWidth: 820 },
        tags.slice(0, 6).join(" · "),
      ),
      el("div", {}, new URL(SITE_URL).host),
    ),
  );
}

// Importados na hora de usar: `seo.ts` importa este arquivo só por `ogPathFor`, e o
// satori e o resvg (binário nativo) não devem entrar em quem não gera imagem.
export async function renderOg(input: OgInput): Promise<Uint8Array> {
  const [{ default: satori }, { Resvg }, loaded] = await Promise.all([
    import("satori"),
    import("@resvg/resvg-js"),
    loadFonts(),
  ]);
  const svg = await satori(card(input), {
    width: OG_WIDTH,
    height: OG_HEIGHT,
    fonts: loaded,
  });
  const png = new Resvg(svg, {
    fitTo: { mode: "width", value: OG_WIDTH },
  }).render();
  return new Uint8Array(png.asPng());
}
