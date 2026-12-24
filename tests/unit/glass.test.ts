import { describe, expect, it } from "vitest";
import { bendAt, bendMap, isBevel, prismMap, rim, type Cut } from "@/lib/glass";

const cut: Cut = { edge: 12, thick: 14, gap: 8, zoom: 1 };
const pill = { width: 80, height: 40, radius: 20, bevel: false };
const stone = { width: 80, height: 40, radius: 14, bevel: true };

describe("isBevel", () => {
  it("reconhece o canto cortado como o navegador o escreve", () => {
    expect(isBevel("bevel")).toBe(true);
    expect(isBevel("superellipse(0)")).toBe(true);
    expect(isBevel("round")).toBe(false);
    expect(isBevel("superellipse(0.5)")).toBe(false);
    expect(isBevel("")).toBe(false);
  });
});

describe("bendAt", () => {
  it("entorta mais na beirada e nada no meio plano", () => {
    expect(bendAt(1, cut)).toBeGreaterThan(bendAt(6, cut));
    expect(bendAt(6, cut)).toBeGreaterThan(0);
    expect(bendAt(12, cut)).toBe(0);
    expect(bendAt(40, cut)).toBe(0);
  });
});

describe("rim", () => {
  it("mede a beirada reta mais perto e aponta para dentro", () => {
    expect(rim(0, -18, pill)).toEqual({ depth: 2, inX: 0, inY: 1 });
    expect(rim(37, 0, { ...stone, width: 80 })).toEqual({
      depth: 3,
      inX: -1,
      inY: 0,
    });
  });

  it("no canto redondo, mede até o arco", () => {
    const { depth, inX, inY } = rim(-34, -14, pill);
    expect(depth).toBeCloseTo(20 - Math.hypot(14, 14));
    expect(inX).toBeCloseTo(Math.SQRT1_2);
    expect(inY).toBeCloseTo(Math.SQRT1_2);
  });

  it("no canto cortado, a face em ângulo desvia toda para o mesmo lado", () => {
    const a = rim(33, 17, stone);
    const b = rim(36, 14, stone);
    expect([a.inX, a.inY]).toEqual([b.inX, b.inY]);
    expect(a.inX).toBeCloseTo(-Math.SQRT1_2);
    expect(a.depth).toBeCloseTo(b.depth);
  });

  it("fora do canto cortado a distância é negativa", () => {
    expect(rim(39, 19, stone).depth).toBeLessThan(0);
  });
});

describe("mapas", () => {
  const at = (map: { pixels: Uint8ClampedArray }, x: number, y: number) =>
    [...map.pixels.slice((y * 80 + x) * 4, (y * 80 + x) * 4 + 2)] as const;

  it("deixam o meio parado e espelham os lados", () => {
    const map = bendMap(pill, cut);
    expect(at(map, 40, 20)).toEqual([128, 128]);
    expect(at(map, 1, 20)[0]).toBeGreaterThan(200);
    expect(at(map, 78, 20)[0]).toBeLessThan(60);
    expect(map.reach).toBeGreaterThan(0);
  });

  it("com aumento, o meio lê mais perto do centro", () => {
    const map = bendMap(pill, { ...cut, zoom: 1.25 });
    expect(at(map, 55, 20)[0]).toBeLessThan(128);
    expect(at(map, 25, 20)[0]).toBeGreaterThan(128);
  });

  it("o prisma só age na beirada, ao longo dela", () => {
    const map = prismMap(pill, 12);
    expect(at(map, 40, 20)).toEqual([128, 128]);
    const [right, down] = at(map, 40, 0);
    expect(right).toBeGreaterThan(200);
    expect(down).toBe(128);
  });
});
