import { describe, expect, it } from "vitest";
import { Carving, cutGem, OUTLINE, type Plane } from "@/scripts/gem/cut";
import { MAX_PLANES } from "@/scripts/gem/shaders";

const finished = cutGem(OUTLINE);
const carving = new Carving(OUTLINE);
const planesOf = (cut: number): Plane[] => {
  const { flat, count } = carving.at(cut);
  return Array.from(
    { length: count },
    (_, i) => [...flat.slice(i * 4, i * 4 + 4)] as unknown as Plane,
  );
};
// Até onde a pedra vai do centro para fora numa direção.
const reach = (planes: readonly Plane[], to: readonly number[]) =>
  Math.min(
    ...planes.map(([x, y, z, d]) => {
      const k = x * to[0]! + y * to[1]! + z * to[2]!;
      return k > 1e-6 ? d / k : Infinity;
    }),
  );
const DIRECTIONS = Array.from({ length: 400 }, (_, i) => {
  const z = 1 - (2 * (i + 0.5)) / 400;
  const turn = Math.PI * (1 + Math.sqrt(5)) * i;
  const flat = Math.sqrt(1 - z * z);
  return [Math.cos(turn) * flat, Math.sin(turn) * flat, z];
});

describe("lapidação", () => {
  it("a pedra pronta é fechada e tem o centro dentro", () => {
    expect(finished.every(([, , , d]) => d > 0)).toBe(true);
    expect(DIRECTIONS.every((to) => reach(finished, to) < 1.5)).toBe(true);
  });

  it("começa só com a pedra bruta, que contém a pronta com folga", () => {
    const { count, polished } = carving.at(0);
    expect(polished).toBe(0);
    expect(count).toBeGreaterThan(10);
    for (const to of DIRECTIONS) {
      expect(reach(planesOf(0), to)).toBeGreaterThan(reach(finished, to));
    }
  });

  it("termina exatamente na pedra pronta, sem sobra da bruta", () => {
    const { count, polished } = carving.at(1);
    expect(count).toBe(finished.length);
    expect(polished).toBe(finished.length);
    planesOf(1).forEach((plane, i) =>
      plane.forEach((n, axis) => expect(n).toBeCloseTo(finished[i]![axis]!, 5)),
    );
  });

  it("só tira material, e um pouco a cada passo", () => {
    const steps = Array.from({ length: 41 }, (_, i) => i / 40);
    let before = DIRECTIONS.map((to) => reach(planesOf(0), to));
    let changed = 0;
    for (const cut of steps.slice(1)) {
      const now = DIRECTIONS.map((to) => reach(planesOf(cut), to));
      now.forEach((r, i) => expect(r).toBeLessThanOrEqual(before[i]! + 1e-5));
      if (now.some((r, i) => r < before[i]! - 1e-4)) changed += 1;
      before = now;
    }
    expect(changed).toBeGreaterThan(30);
  });

  it("nunca passa do que o shader aceita", () => {
    for (let cut = 0; cut <= 1; cut += 0.01) {
      expect(carving.at(cut).count).toBeLessThanOrEqual(MAX_PLANES);
    }
  });
});
