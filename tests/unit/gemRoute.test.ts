import { describe, expect, it } from "vitest";
import { flights, glide, NEAR, route } from "@/scripts/gem/route";

const way = (middles: number[], near = NEAR, apart: boolean[] = []) =>
  route(middles, flights(middles, near, apart));

describe("caminho do rubi", () => {
  it("espera na primeira parada enquanto ela não chega ao meio", () => {
    expect(way([0.4, 1.5])).toEqual({ index: 0, travel: 0, fade: 1 });
  });

  it("fica na última depois que ela passa", () => {
    expect(way([-3, -1])).toEqual({ index: 1, travel: 0, fade: 1 });
  });

  it("entre paradas próximas, vai de uma à outra sem sumir", () => {
    const travels = [0, 0.3, 0.6, 0.9, 1.19].map(
      (y) => way([-y, 1.2 - y]).travel,
    );
    expect(travels[0]).toBe(0);
    expect(travels[2]).toBeCloseTo(0.5, 5);
    expect(travels[4]).toBeCloseTo(1, 5);
    expect([...travels].sort((a, b) => a - b)).toEqual(travels);
  });

  it("a uma janela de distância, a viagem usa quase toda a rolagem", () => {
    const at = (y: number) => way([-y, 1 - y]).travel;
    expect(at(0.1)).toBeCloseTo(0, 5);
    expect(at(0.2)).toBeGreaterThan(0.03);
    expect(at(0.8)).toBeLessThan(0.97);
    expect(at(0.9)).toBeCloseTo(1, 5);
  });

  it("mais longe, espera nas pontas para não cruzar o texto o tempo todo", () => {
    const at = (y: number) => way([-y, 1.6 - y]).travel;
    expect(at(0.35)).toBe(0);
    expect(at(1.25)).toBeCloseTo(1, 5);
  });

  it("entre paradas distantes, some no meio e já está na outra", () => {
    const at = (y: number) => way([-y, 4 - y]);
    expect(at(0.5)).toMatchObject({ travel: 0, fade: 1 });
    expect(at(2)).toMatchObject({ fade: 0 });
    expect(at(3.5)).toMatchObject({ travel: 1, fade: 1 });
  });

  it("parada que entra separada não é cruzada, mesmo perto", () => {
    const at = (y: number) => way([-y, 1.2 - y], NEAR, [false, true]);
    expect(at(0.3)).toMatchObject({ travel: 0, fade: 1 });
    expect(at(0.6)).toMatchObject({ fade: 0 });
    expect(at(0.9)).toMatchObject({ travel: 1, fade: 1 });
  });
});

describe("deslize do rubi", () => {
  const flies = [true, false, true];

  it("anda uma parte do que falta e chega", () => {
    expect(glide(0, 1, 0.25, flies)).toBeCloseTo(0.25, 5);
    expect(glide(0.9995, 1, 0.25, flies)).toBe(1);
  });

  it("termina a viagem mesmo que a rolagem já esteja no trecho seguinte", () => {
    expect(glide(0.6, 1, 0.5, flies)).toBeCloseTo(0.8, 5);
  });

  it("onde a pedra some e aparece, não atravessa", () => {
    expect(glide(1, 2, 0.25, flies)).toBe(2);
    expect(glide(0.4, 2.3, 0.25, flies)).toBe(2.3);
    expect(glide(2, 1, 0.25, flies)).toBe(1);
  });
});
