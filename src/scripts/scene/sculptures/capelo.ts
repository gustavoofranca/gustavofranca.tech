import { overshoot, span, type Kit, type Tone } from "../kit";
import type { Sculpture } from ".";

const FLAT = Math.PI / 2;

function book(kit: Kit, y: number, ry: number, tone: Tone, wide: number) {
  kit.group({ y, ry }, () => {
    for (const side of [-1, 1]) {
      kit.box(0, side * 0.5, 0, wide, 0.2, 4.6, tone, { edge: 0.08 });
    }
    kit.box(-wide / 2 + 0.12, 0, 0, 0.24, 1.16, 4.6, tone, { edge: 0.09 });
    kit.box(0.08, 0, 0, wide - 0.36, 0.82, 4.3, "paper", { edge: 0.04 });
  });
}

// Prime Edu: três livros e o capelo que pousa em cima.
export const cap: Sculpture = {
  size: () => [9.2, 9],
  pitch: 0.36,
  yaw: -0.5,
  swing: 0.9,
  floor: -3.75,
  build(kit, { scroll, time }) {
    book(kit, -3.1, 0.1, "ruby", 6.4);
    book(kit, -1.86, -0.24, "ink", 5.9);
    book(kit, -0.62, 0.2, "ruby", 5.6);
    const land = overshoot(span(scroll, 0.16, 0.44));
    kit.group(
      { y: 0.72 + (1 - land) * 3.4, rz: (1 - land) * 0.5, ry: 0.32 },
      () => {
        kit.disc(0, 0, 0, 2.9, 1.25, "ink", { rx: FLAT, edge: 0.14 });
        kit.box(0, 0.86, 0, 5.2, 5.2, 0.3, "ink", {
          rx: FLAT,
          rz: FLAT / 2,
          corner: 0.16,
          edge: 0.1,
        });
        kit.disc(0, 1.08, 0, 0.62, 0.22, "ruby", { rx: FLAT, edge: 0.08 });
        // Franja: cordão até a borda e o pendão que balança.
        kit.group({ y: 1.1, ry: -0.6 }, () => {
          kit.box(1.4, 0, 0, 2.8, 0.14, 0.14, "ruby", { edge: 0.06 });
          kit.group(
            { x: 2.8, rz: Math.sin(time * 1.9) * 0.14 + (1 - land) * 0.8 },
            () => {
              kit.rod(0, 0, 0, -1.2, 0, 0.14, "ruby");
              kit.box(0, -1.4, 0, 0.42, 0.3, 0.42, "paper", { edge: 0.1 });
              kit.box(0, -2, 0, 0.5, 1, 0.5, "ruby", { edge: 0.12 });
            },
          );
        });
      },
    );
  },
};
