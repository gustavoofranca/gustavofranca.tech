import { describe, expect, test } from "vitest";
import {
  chapterPalette,
  cursorShape,
  cursorTarget,
  magnet,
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

describe("cursorTarget", () => {
  test("reconhece capa, link, título e nada", () => {
    expect(cursorTarget(inside('[data-cursor="cover"]'))).toBe("cover");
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
    expect(cursorTarget(inside("a", '[data-cursor="cover"]'))).toBe("cover");
    expect(cursorTarget(inside("h2", "a"))).toBe("link");
  });
});

describe("cursorShape", () => {
  test("formas fixas", () => {
    expect(cursorShape("none")).toEqual({
      width: 34,
      height: 34,
      borderRadius: 17,
      core: 1,
    });
    expect(cursorShape("big")).toEqual({
      width: 76,
      height: 76,
      borderRadius: 38,
      core: 1,
    });
    expect(cursorShape("cover")).toEqual({
      width: 88,
      height: 88,
      borderRadius: 44,
      core: 9,
    });
  });

  test("link vira pílula em volta do elemento", () => {
    expect(cursorShape("link", { width: 62, height: 17 })).toEqual({
      width: 82,
      height: 29,
      borderRadius: 14.5,
      core: 0.6,
    });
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
    const at = magnet({ x: 110, y: 50 }, rect);
    expect(at.x).toBeCloseTo(57.2);
    expect(at.y).toBe(50);
  });

  test("aceita outra força e usa a posição do elemento", () => {
    expect(
      magnet(
        { x: 40, y: 90 },
        { left: 20, top: 40, width: 40, height: 20 },
        0.5,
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
