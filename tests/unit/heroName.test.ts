import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import {
  HERO_NAME,
  HERO_X0,
  STRETCH_MAX,
  STRETCH_MIN,
  letterWidths,
} from "../../src/lib/heroName";

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

describe("letterWidths", () => {
  test.each([0, 0.2, 0.5, 0.83, 1])(
    "soma constante e dentro do eixo em x=%s",
    (x) => {
      const widths = letterWidths(7, x);
      expect(widths).toHaveLength(7);
      expect(sum(widths)).toBeCloseTo(sum(letterWidths(7, 0.5)), 1);
      for (const w of widths) {
        expect(w).toBeGreaterThanOrEqual(62);
        expect(w).toBeLessThanOrEqual(125);
      }
    },
  );

  test("a letra sob o bloco é a mais larga", () => {
    const widths = letterWidths(7, 0.5);
    expect(widths.indexOf(Math.max(...widths))).toBe(3);
  });

  test("x fora de 0 a 1 é limitado", () => {
    expect(letterWidths(7, 9)).toEqual(letterWidths(7, 1));
    expect(letterWidths(7, -3)).toEqual(letterWidths(7, 0));
  });

  test("os limites do eixo são os da fonte do nome", () => {
    expect([STRETCH_MIN, STRETCH_MAX]).toEqual([62, 125]);
  });
});

// A primeira pintura não espera JavaScript: as larguras iniciais ficam no CSS estático
// (src/styles/heroName.css) e precisam ser as que o script calcularia na posição inicial.
describe("larguras iniciais no CSS", () => {
  const css = readFileSync("src/styles/heroName.css", "utf8");

  test("batem com letterWidths(7, HERO_X0)", () => {
    const found = [...css.matchAll(/--w(\d):\s*([\d.]+)%/g)].map((m) => [
      Number(m[1]),
      Number(m[2]),
    ]);
    const expected = letterWidths(HERO_NAME.length, HERO_X0);
    expect(found.map(([i]) => i)).toEqual(expected.map((_, i) => i));
    found.forEach(([i, w]) => expect(w).toBeCloseTo(expected[i!]!, 1));
  });
});
