import { describe, expect, it } from "vitest";
import { clamp, follow, mix, smooth, turned } from "@/scripts/gem/math";

describe("contas do movimento", () => {
  it("prende, mistura e suaviza", () => {
    expect([clamp(-1), clamp(0.4), clamp(3)]).toEqual([0, 0.4, 1]);
    expect(mix(2, 4, 0.25)).toBe(2.5);
    expect([smooth(-1), smooth(0.5), smooth(2)]).toEqual([0, 0.5, 1]);
  });

  it("anda o mesmo tanto em um quadro longo ou em dois curtos", () => {
    const once = follow(0.032, 6);
    const twice = 1 - (1 - follow(0.016, 6)) ** 2;
    expect(twice).toBeCloseTo(once, 10);
  });

  it("gira sem deformar", () => {
    const m = turned(0.4, -0.7, 1.1);
    const column = (i: number) => m.slice(i * 3, i * 3 + 3);
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        const dot = column(i).reduce((sum, n, k) => sum + n * column(j)[k]!, 0);
        expect(dot).toBeCloseTo(i === j ? 1 : 0, 10);
      }
    }
  });
});
