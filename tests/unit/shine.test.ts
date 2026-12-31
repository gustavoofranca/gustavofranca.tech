import { describe, expect, it } from "vitest";
import { spring, still } from "@/lib/motion";
import { gapTo, lean, lightOn } from "@/lib/shine";

const box = { left: 100, top: 100, width: 200, height: 50 };

describe("luz e ímã do botão", () => {
  it("a luz vem do lado do ponteiro e some em cima do meio", () => {
    expect(lightOn(box, { x: 200, y: 125 })).toEqual({ x: 0, y: 0 });
    expect(lightOn(box, { x: 1200, y: 125 })).toEqual({ x: 1, y: 0 });
  });

  it("a distância é zero em cima do botão", () => {
    expect(gapTo(box, { x: 150, y: 110 })).toBe(0);
    expect(gapTo(box, { x: 330, y: 190 })).toBe(50);
  });

  it("o botão cede até 5 px, e menos quando o ponteiro está longe", () => {
    expect(lean(box, { x: 900, y: 125 }, 1)).toEqual({ x: 5, y: 0 });
    expect(lean(box, { x: 900, y: 125 }, 0.5)).toEqual({ x: 2.5, y: 0 });
    expect(lean(box, { x: 200, y: 0 }, 1)).toEqual({ x: 0, y: -4 });
  });
});

describe("mola", () => {
  it("passa um pouco do destino antes de parar nele", () => {
    const goal = { x: 8, y: 0 };
    let now = { x: 0, y: 0, vx: 0, vy: 0 };
    let farthest = 0;
    for (let i = 0; i < 90; i++) {
      now = spring(now, goal, 1 / 60);
      farthest = Math.max(farthest, now.x);
    }
    expect(farthest).toBeGreaterThan(8);
    expect(farthest).toBeLessThan(9);
    expect(still(now, goal)).toBe(true);
  });
});
