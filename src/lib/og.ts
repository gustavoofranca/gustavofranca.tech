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
} as const;

const NAME = "Gustavo França";
const SANS = "Geologica";
const ASSETS = join(process.cwd(), "src/assets");

type Font = { name: string; data: Buffer; weight: 500 | 800; style: "normal" };

interface Assets {
  fonts: Font[];
  // O rubi das páginas claras, já em PNG: o desenhista da imagem não lê WebP.
  gem: string;
}

// Lidos uma vez por processo: o build gera dezenas de imagens com os mesmos arquivos.
let assets: Promise<Assets> | undefined;

function loadAssets(): Promise<Assets> {
  assets ??= (async () => {
    const { default: sharp } = await import("sharp");
    const [gem, ...fonts] = await Promise.all([
      sharp(join(ASSETS, "gem/claro.webp")).png().toBuffer(),
      ...([500, 800] as const).map(async (weight) => ({
        name: SANS,
        weight,
        style: "normal" as const,
        data: await readFile(join(ASSETS, `fonts/geologica-og-${weight}.ttf`)),
      })),
    ]);
    return { fonts, gem: `data:image/png;base64,${gem.toString("base64")}` };
  })();
  return assets;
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
  if (title.length <= 14) return 108;
  if (title.length <= 28) return 84;
  if (title.length <= 48) return 64;
  return 50;
}

// O chão preto com o topo cortado, como o dos capítulos do site.
const GROUND = 176;
const CUT = 60;

// A pedra ocupa o miolo do arquivo, que tem folga em volta para a luz na página.
const GEM = { width: 790, height: 1047, x: 965, y: 296 };

function card({ title, subtitle, tags }: OgInput, gem: string) {
  return el(
    "div",
    {
      position: "relative",
      display: "flex",
      width: OG_WIDTH,
      height: OG_HEIGHT,
      backgroundColor: COLOR.bg,
      color: COLOR.fg,
      fontFamily: SANS,
      fontWeight: 500,
    },
    el("div", {
      position: "absolute",
      left: 0,
      bottom: 0,
      width: OG_WIDTH,
      height: GROUND,
      backgroundColor: COLOR.fg,
      clipPath: `polygon(0px ${CUT}px, 192px 0px, 1008px 0px, ${OG_WIDTH}px ${CUT}px, ${OG_WIDTH}px ${GROUND}px, 0px ${GROUND}px)`,
    }),
    createElement("img", {
      src: gem,
      width: GEM.width,
      height: GEM.height,
      style: {
        position: "absolute",
        left: GEM.x - GEM.width / 2,
        top: GEM.y - GEM.height / 2,
      },
    }),
    el(
      "div",
      {
        position: "absolute",
        left: 64,
        top: 56,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        width: 660,
        height: OG_HEIGHT - GROUND - 72,
      },
      el(
        "div",
        {
          fontSize: titleSize(title),
          fontWeight: 800,
          lineHeight: 0.98,
          letterSpacing: "-0.035em",
          lineClamp: 3,
        },
        title,
      ),
      el(
        "div",
        {
          marginTop: 24,
          fontSize: 30,
          lineHeight: 1.35,
          color: COLOR.muted,
          lineClamp: 3,
        },
        subtitle,
      ),
    ),
    el(
      "div",
      {
        position: "absolute",
        left: 64,
        right: 64,
        bottom: 40,
        display: "flex",
        justifyContent: "space-between",
        color: COLOR.bg,
        fontSize: 28,
      },
      // Na home o nome já é o título: ali vão os projetos.
      el(
        "div",
        { maxWidth: 680, lineClamp: 1 },
        title === NAME ? tags.slice(0, 2).join(", ") : NAME,
      ),
      el("div", {}, new URL(SITE_URL).host),
    ),
  );
}

// Importados na hora de usar: `seo.ts` importa este arquivo só por `ogPathFor`, e o
// satori e o resvg (binário nativo) não devem entrar em quem não gera imagem.
export async function renderOg(input: OgInput): Promise<Uint8Array> {
  const [{ default: satori }, { Resvg }, { fonts, gem }] = await Promise.all([
    import("satori"),
    import("@resvg/resvg-js"),
    loadAssets(),
  ]);
  const svg = await satori(card(input, gem), {
    width: OG_WIDTH,
    height: OG_HEIGHT,
    fonts,
  });
  const png = new Resvg(svg, {
    fitTo: { mode: "width", value: OG_WIDTH },
  }).render();
  // Com a pedra o arquivo passa de 350 KB; em 256 cores fica perto de 100 e não se nota.
  const { default: sharp } = await import("sharp");
  return new Uint8Array(
    await sharp(png.asPng()).png({ palette: true }).toBuffer(),
  );
}
