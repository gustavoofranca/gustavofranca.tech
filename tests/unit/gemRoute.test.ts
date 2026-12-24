import { describe, expect, it } from "vitest";
import { NEAR, route } from "@/scripts/gem/route";

describe("caminho do rubi", () => {
  it("espera na primeira parada enquanto ela não chega ao meio", () => {
    expect(route([0.4, 1.5], NEAR)).toEqual({ index: 0, travel: 0, fade: 1 });
  });

  it("fica na última depois que ela passa", () => {
    expect(route([-3, -1], NEAR)).toEqual({ index: 1, travel: 0, fade: 1 });
  });

  it("entre paradas próximas, vai de uma à outra sem sumir", () => {
    const travels = [0, 0.3, 0.6, 0.9, 1.19].map(
      (y) => route([-y, 1.2 - y], NEAR).travel,
    );
    expect(travels[0]).toBe(0);
    expect(travels[2]).toBeCloseTo(0.5, 5);
    expect(travels[4]).toBeCloseTo(1, 5);
    expect([...travels].sort((a, b) => a - b)).toEqual(travels);
  });

  it("entre paradas distantes, some no meio e já está na outra", () => {
    const at = (y: number) => route([-y, 4 - y], NEAR);
    expect(at(0.5)).toMatchObject({ travel: 0, fade: 1 });
    expect(at(2)).toMatchObject({ fade: 0 });
    expect(at(3.5)).toMatchObject({ travel: 1, fade: 1 });
  });

  it("parada que entra separada não é cruzada, mesmo perto", () => {
    const at = (y: number) => route([-y, 1.2 - y], NEAR, [false, true]);
    expect(at(0.3)).toMatchObject({ travel: 0, fade: 1 });
    expect(at(0.6)).toMatchObject({ fade: 0 });
    expect(at(0.9)).toMatchObject({ travel: 1, fade: 1 });
  });
});
