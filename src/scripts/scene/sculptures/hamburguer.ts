import { chance, smooth, span } from "../kit";
import type { Sculpture } from ".";

const FLAT = Math.PI / 2;

// Restaurant Management: o hambúrguer que se abre em camadas no meio da rolagem.
export const burger: Sculpture = {
  size: () => [9, 10.8],
  pitch: 0.3,
  yaw: -0.4,
  swing: 1.1,
  floor: -3.7,
  build(kit, { scroll, time }) {
    const open =
      smooth(span(scroll, 0.14, 0.42)) * (1 - smooth(span(scroll, 0.62, 0.86)));
    const lift = (level: number) => level * (0.12 + open * 0.62);
    const round = (
      y: number,
      size: number,
      depth: number,
      tone: "ruby" | "deep" | "ink" | "paper" | "stone",
      edge: number,
    ) => kit.disc(0, y, 0, size, depth, tone, { rx: FLAT, edge });
    round(-3, 6, 1.25, "ruby", 0.5);
    // Alface: abas em volta, um pouco tortas.
    for (let i = 0; i < 18; i += 1) {
      const angle = (i / 18) * Math.PI * 2;
      kit.group({ y: -2.22 + lift(0.6), ry: angle }, () => {
        kit.box(2.35, 0, 0, 1.7, 0.18, 1.2, "paper", {
          rz: -0.16 + Math.sin(i * 2.4) * 0.16,
          edge: 0.08,
        });
      });
    }
    round(-1.62 + lift(1.4), 6.1, 0.95, "ink", 0.4);
    kit.box(0, -1.02 + lift(2.2), 0, 5.1, 5.1, 0.24, "stone", {
      rx: FLAT,
      rz: 0.5,
      corner: 0.3,
      edge: 0.1,
    });
    for (const [x, z] of [
      [-1.15, 0.85],
      [1.2, 0.75],
      [0, -1.2],
    ] as const) {
      kit.disc(x, -0.74 + lift(3), z, 2.5, 0.3, "deep", {
        rx: FLAT,
        edge: 0.1,
      });
    }
    kit.group(
      { y: 0.42 + lift(4), rz: Math.sin(time * 1.1) * 0.02 + open * 0.08 },
      () => {
        // Pão de cima: disco baixo com uma calota mais arredondada.
        round(-0.35, 6.2, 1.1, "ruby", 0.5);
        round(0.22, 6, 1.9, "ruby", 0.94);
        for (let i = 0; i < 22; i += 1) {
          const angle = i * 2.4;
          const far = Math.sqrt((i + 0.6) / 22) * 2.15;
          kit.box(
            Math.cos(angle) * far,
            1.19,
            Math.sin(angle) * far,
            0.2,
            0.12,
            0.36,
            "paper",
            { ry: chance(i) * 3, edge: 0.06 },
          );
        }
      },
    );
  },
};
