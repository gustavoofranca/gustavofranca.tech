import { describe, expect, test } from "vitest";
import {
  positionToScroll,
  scrollToPosition,
  targetIndex,
  visibleIndexes,
  wrapIndex,
} from "../../src/lib/carousel";

describe("carrossel", () => {
  test("rolagem vira posição, com parada em cada projeto", () => {
    const at = (px: number) => scrollToPosition(px, 100, 5);
    expect([at(-50), at(0), at(25), at(45)]).toEqual([0, 0, 0, 0]);
    expect(at(75)).toBeCloseTo(0.5);
    expect([at(105), at(125), at(145)]).toEqual([1, 1, 1]);
    expect([at(425), at(9999)]).toEqual([4, 4]);
    expect(scrollToPosition(10, 0, 5)).toBe(0);
  });

  test("ida e volta entre projeto e rolagem", () => {
    for (let i = 0; i < 5; i++) {
      expect(scrollToPosition(positionToScroll(i, 100), 100, 5)).toBe(i);
    }
  });

  test("pontas conforme a quantidade", () => {
    expect(targetIndex(0, 1, 1)).toBe(0);
    expect([targetIndex(1, 1, 2), targetIndex(0, -1, 2)]).toEqual([1, 0]);
    expect([targetIndex(1, -1, 2), targetIndex(0, 1, 2)]).toEqual([0, 1]);
    expect([targetIndex(4, 1, 5), targetIndex(0, -1, 5)]).toEqual([0, 4]);
  });

  test("só o atual e os vizinhos", () => {
    expect(visibleIndexes(0, 5).sort()).toEqual([0, 1, 4]);
    expect(visibleIndexes(0, 2).sort()).toEqual([0, 1]);
    expect(visibleIndexes(0, 1)).toEqual([0]);
    expect(visibleIndexes(0, 0)).toEqual([]);
  });

  test("índice dá a volta", () => {
    expect([wrapIndex(-1, 5), wrapIndex(5, 5), wrapIndex(7, 5)]).toEqual([
      4, 0, 2,
    ]);
    expect(wrapIndex(3, 0)).toBe(0);
  });
});
