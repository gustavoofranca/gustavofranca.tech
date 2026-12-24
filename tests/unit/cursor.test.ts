import { describe, expect, it } from "vitest";
import {
  around,
  aroundLabel,
  aroundLink,
  cursorKind,
  follow,
  over,
  resting,
  settled,
  stretch,
  wraps,
} from "@/lib/cursor";

// Só o que `closest` responde interessa: finge um elemento que casa com estes seletores.
const inside = (...found: string[]) => ({
  closest: (selectors: string) =>
    found.some((one) => selectors.includes(one)) || null,
});

describe("cursorKind", () => {
  it.each([
    [null, "none"],
    [inside(), "none"],
    [inside("textarea"), "text"],
    [inside(".glass-button", "a, button"), "glass"],
    [inside("a[data-cursor-cover]", "a, button"), "cover"],
    [inside("a, button"), "link"],
    [inside("[data-gem]"), "gem"],
    [inside("[data-lens]"), "word"],
  ])("%#: reconhece o que está embaixo", (el, kind) => {
    expect(cursorKind(el)).toBe(kind);
  });
});

describe("formas da lente", () => {
  const rect = { left: 100, top: 50, width: 160, height: 48 };

  it("no botão de vidro, é o próprio botão", () => {
    expect(over(rect, { radius: 15, bevel: true })).toEqual({
      x: 180,
      y: 74,
      width: 160,
      height: 48,
      radius: 15,
      bevel: true,
    });
  });

  it("em link com caixa, contorna a 5 px sem sair do lugar", () => {
    const box = aroundLink(
      rect,
      { x: 110, y: 60 },
      { radius: 10, bevel: false },
    );
    expect(box).toMatchObject({ x: 180, y: 74, width: 170, height: 58 });
    expect(box.radius).toBe(15);
  });

  it("em texto solto, cede no máximo 3 px na direção do ponteiro", () => {
    expect(aroundLink(rect, { x: 0, y: 74 })).toMatchObject({ x: 177, y: 74 });
  });

  it("só contorna o que tem tamanho de link, não uma faixa da página", () => {
    expect(wraps({ width: 170, height: 58 })).toBe(true);
    // Título de projeto em duas linhas.
    expect(wraps({ width: 660, height: 100 })).toBe(true);
    expect(wraps({ width: 1462, height: 426 })).toBe(false);
    expect(wraps({ width: 340, height: 420 })).toBe(false);
  });

  it("com etiqueta, cresce com o texto", () => {
    expect(aroundLabel({ x: 0, y: 0 }, 120).width).toBeGreaterThan(
      aroundLabel({ x: 0, y: 0 }, 60).width,
    );
  });
});

describe("mola da lente", () => {
  const goal = around({ x: 300, y: 120 });
  const run = (hertz: number, seconds: number) => {
    let lens = resting(around({ x: 0, y: 0 }));
    for (let i = 0; i < hertz * seconds; i++) {
      lens = follow(lens, goal, 1 / hertz);
    }
    return lens;
  };

  it("chega ao destino e para", () => {
    expect(settled(run(60, 0.1), goal)).toBe(false);
    expect(settled(run(60, 1), goal)).toBe(true);
  });

  it("faz o mesmo caminho em 60 e em 144 quadros por segundo", () => {
    expect(run(60, 0.25).box.x).toBeCloseTo(run(144, 0.25).box.x, 0);
  });

  it("estica só em movimento, até 20%", () => {
    expect(stretch(resting(goal)).by).toBe(0);
    const { by, angle } = stretch(run(60, 0.05));
    expect(by).toBeGreaterThan(0);
    expect(by).toBeLessThanOrEqual(0.2);
    expect(angle).toBeCloseTo(Math.atan2(120, 300), 1);
  });
});
