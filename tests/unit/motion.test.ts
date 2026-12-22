import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import {
  chapterPalette,
  cursorShape,
  cursorTarget,
  magnet,
  pickAnchor,
  readingAnchor,
  selectionColors,
  parseCount,
  shouldPin,
} from "../../src/lib/motion";

// Sem DOM no ambiente de teste: um `closest` falso que casa os seletores dados.
const inside = (...matches: string[]) => ({
  closest: (selectors: string) =>
    selectors.split(",").some((s) => matches.includes(s.trim())) ? {} : null,
});

describe("shouldPin", () => {
  test("só prende o que cabe na tela", () => {
    expect(shouldPin(700, 800, 1280)).toBe(true);
    expect(shouldPin(800, 800, 768)).toBe(true);
    expect(shouldPin(900, 800, 1280)).toBe(false);
  });

  test("no celular só prende se for liberado, e ainda precisa caber", () => {
    expect(shouldPin(700, 800, 390)).toBe(false);
    expect(shouldPin(700, 800, 390, { mobileOk: true })).toBe(true);
    expect(shouldPin(900, 800, 390, { mobileOk: true })).toBe(false);
  });
});

describe("chapterPalette", () => {
  test.each([
    ["paper", "#FFFFFF", "#000000", "#D00C50", "#FFFFFF"],
    ["ink", "#000000", "#FFFFFF", "#D00C50", "#FFFFFF"],
    ["accent", "#D00C50", "#FFFFFF", "#FFFFFF", "#D00C50"],
    ["surface-2", "#F1F0EE", "#000000", "#D00C50", "#FFFFFF"],
  ] as const)(
    "cores do capítulo %s",
    (name, bg, fg, cursorFill, cursorRing) => {
      expect(chapterPalette(name)).toEqual({ bg, fg, cursorFill, cursorRing });
    },
  );
});

// motion.ts repete em hexadecimal as cores de tokens.css (o GSAP precisa de cor concreta
// para interpolar): este teste não deixa o espelho divergir.
describe("chapterPalette espelha tokens.css", () => {
  const css = readFileSync(
    new URL("../../src/styles/tokens.css", import.meta.url),
    "utf8",
  );

  // Declarações do primeiro bloco cujo seletor começa com `selector`, por cima do :root.
  function tokensOf(selector: string) {
    const block = (start: string) => {
      const at = css.search(
        new RegExp(`^\\s*${start.replace(".", "\\.")}[,\\s]`, "m"),
      );
      expect(at, start).toBeGreaterThanOrEqual(0);
      const body = css.slice(css.indexOf("{", at) + 1, css.indexOf("}", at));
      return Object.fromEntries(
        [...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]),
      );
    };
    const tokens: Record<string, string | undefined> = {
      ...block(":root"),
      ...block(selector),
    };
    return (name: string): string | undefined => {
      const value = tokens[name];
      const alias = /^var\((--[\w-]+)\)$/.exec(value ?? "")?.[1];
      return (alias ? tokens[alias] : value)?.toUpperCase();
    };
  }

  test.each([
    ["paper", ":root", "--bg", "--fg", "--ruby", "--cursor-edge"],
    ["ink", ".on-ink", "--bg", "--fg", "--ruby", "--cursor-edge"],
    ["accent", ".on-accent", "--bg", "--fg", "--cursor-edge", "--ruby"],
    ["surface-2", ".on-surface-2", "--bg", "--fg", "--ruby", "--cursor-edge"],
  ] as const)("%s", (name, selector, bg, fg, cursorFill, cursorRing) => {
    const token = tokensOf(selector);
    expect(chapterPalette(name)).toEqual({
      bg: token(bg),
      fg: token(fg),
      cursorFill: token(cursorFill),
      cursorRing: token(cursorRing),
    });
  });
});

// A capa só tem clique com o carrossel ligado; na lista achatada é imagem comum.
const COVER = '[data-carousel-state="on"] [data-cursor="cover"]';

describe("cursorTarget", () => {
  test("reconhece capa, link, título e nada", () => {
    expect(cursorTarget(inside(COVER))).toBe("cover");
    expect(cursorTarget(inside("a"))).toBe("link");
    expect(cursorTarget(inside("button"))).toBe("link");
    expect(cursorTarget(inside("[role=button]"))).toBe("link");
    expect(cursorTarget(inside("h1"))).toBe("big");
    expect(cursorTarget(inside("h2"))).toBe("big");
    expect(cursorTarget(inside('[data-cursor="big"]'))).toBe("big");
    expect(cursorTarget(inside("p"))).toBe("none");
    expect(cursorTarget(null)).toBe("none");
  });

  test("capa vence link, e link vence título", () => {
    expect(cursorTarget(inside("a", COVER))).toBe("cover");
    expect(cursorTarget(inside("h2", "a"))).toBe("link");
  });
});

describe("cursorShape", () => {
  const circle = (size: number) => ({
    width: size,
    height: size,
    borderRadius: size / 2,
  });

  test.each([
    ["none", 34, 8],
    ["big", 76, 8],
    ["cover", 88, 72],
  ] as const)("%s: anel de %i px e ponto de %i px", (target, ring, core) => {
    expect(cursorShape(target)).toEqual({
      ...circle(ring),
      core: circle(core),
    });
  });

  test("texto solto vira pílula com folga, e o ponto a borda colada por dentro", () => {
    expect(cursorShape("link", { width: 62, height: 20 })).toEqual({
      width: 86,
      height: 38,
      borderRadius: 19,
      core: { width: 82, height: 34, borderRadius: 17 },
    });
  });

  test("texto grande não vira cápsula: o raio para em 24 px", () => {
    const shape = cursorShape("link", { width: 361, height: 42 });
    expect(shape.borderRadius).toBe(24);
    expect(shape.core.borderRadius).toBe(22);
  });

  test("botão reto tem anel reto, a menos de 8 px do vizinho", () => {
    expect(cursorShape("link", { width: 139, height: 48, corner: 0 })).toEqual({
      width: 151,
      height: 60,
      borderRadius: 0,
      core: { width: 147, height: 56, borderRadius: 0 },
    });
  });

  test("botão arredondado tem anel concêntrico, até o círculo", () => {
    expect(
      cursorShape("link", { width: 100, height: 40, corner: 8 }).borderRadius,
    ).toBe(14);
    expect(
      cursorShape("link", { width: 40, height: 40, corner: 9999 }).borderRadius,
    ).toBe(26);
  });

  test("link sem medida fica no repouso", () => {
    expect(cursorShape("link")).toEqual(cursorShape("none"));
  });
});

describe("selectionColors", () => {
  test("inverte a cor do texto selecionado", () => {
    expect(selectionColors("#000000")).toEqual({
      bg: "#D00C50",
      fg: "#FFFFFF",
    });
    expect(selectionColors("#FFFFFF")).toEqual({
      bg: "#FFFFFF",
      fg: "#000000",
    });
  });
});

describe("magnet", () => {
  const rect = { left: 0, top: 0, width: 100, height: 100 };

  test("puxa 12% do centro na direção do ponteiro", () => {
    const at = magnet({ x: 75, y: 50 }, rect);
    expect(at.x).toBeCloseTo(53);
    expect(at.y).toBe(50);
  });

  test("não puxa mais que 3 px, e força 0 deixa no centro", () => {
    expect(magnet({ x: 400, y: -400 }, rect)).toEqual({ x: 53, y: 47 });
    expect(magnet({ x: 90, y: 10 }, rect, 0)).toEqual({ x: 50, y: 50 });
  });

  test("aceita outra força e usa a posição do elemento", () => {
    expect(
      magnet(
        { x: 40, y: 90 },
        { left: 20, top: 40, width: 40, height: 20 },
        0.5,
        50,
      ),
    ).toEqual({ x: 40, y: 70 });
  });
});

describe("parseCount", () => {
  test.each([
    ["441", 441, "200", 200],
    ["3,5 ms", 3.5, "1,2 ms", 1.2],
    ["3.5 ms", 3.5, "1.2 ms", 1.2],
    ["95%", 95, "7%", 7],
  ])("%s: lê o número e formata como o original", (text, value, out, n) => {
    const count = parseCount(text);
    expect(count?.value).toBe(value);
    expect(count?.format(n)).toBe(out);
    expect(count?.format(value)).toBe(text);
  });

  test("sem número não há contagem", () => {
    expect(parseCount("rápido")).toBeNull();
  });
});

describe("readingAnchor", () => {
  test("é o último capítulo que já passou da linha, com o topo dele", () => {
    expect(readingAnchor([-900, -100, 500], 58)).toEqual({
      index: 1,
      top: -100,
    });
  });

  test("antes do primeiro capítulo não há lugar a manter", () => {
    expect(readingAnchor([200, 900], 58)).toBeNull();
    expect(readingAnchor([], 58)).toBeNull();
  });
});

describe("pickAnchor", () => {
  const visible = { index: 4, top: -316 };
  const saved = { index: 5, top: -100 };
  const base = {
    visible,
    saved: JSON.stringify(saved),
    navigation: "reload",
    moved: false,
    scrollY: 4000,
    count: 9,
  };

  test("recarregar ou voltar: vale o lugar guardado na saída", () => {
    expect(pickAnchor(base)).toEqual(saved);
    expect(pickAnchor({ ...base, navigation: "back_forward" })).toEqual(saved);
  });

  test("visita nova ou quem já mexeu: vale o que está na tela", () => {
    expect(pickAnchor({ ...base, navigation: "navigate" })).toEqual(visible);
    expect(pickAnchor({ ...base, moved: true })).toEqual(visible);
  });

  test("guardado ausente, quebrado ou de capítulo que sumiu é ignorado", () => {
    for (const bad of [
      null,
      "{",
      "null",
      '{"index":"5","top":0}',
      '{"index":12,"top":0}',
      '{"index":-1,"top":0}',
    ]) {
      expect(pickAnchor({ ...base, saved: bad })).toEqual(visible);
    }
  });

  test("no topo da página não há o que mover", () => {
    expect(pickAnchor({ ...base, scrollY: 0 })).toBeNull();
  });
});
