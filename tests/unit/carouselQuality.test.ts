import { describe, expect, it } from "vitest";
import { adaptQuality, QUALITY_WINDOW } from "@/scripts/carousel/quality";

const frames = (ms: number, n = QUALITY_WINDOW) => Array<number>(n).fill(ms);

describe("adaptQuality", () => {
  it("mantém com quadros rápidos", () => {
    expect(adaptQuality(1, frames(8))).toBe(1);
  });

  it("não decide com janela curta demais", () => {
    expect(adaptQuality(1, frames(200, QUALITY_WINDOW - 1))).toBe(1);
  });

  it("um engasgo isolado não baixa a resolução (mediana)", () => {
    const window = frames(16);
    window[2] = 900;
    window[3] = 700;
    expect(adaptQuality(1, window)).toBe(1);
  });

  it("quadros lentos de verdade baixam a resolução", () => {
    expect(adaptQuality(1, frames(120))).toBeCloseTo(0.7);
    expect(adaptQuality(0.7, frames(120))).toBeCloseTo(0.49);
  });

  it("respeita o piso", () => {
    expect(adaptQuality(0.49, frames(300))).toBe(0.49);
  });
});
