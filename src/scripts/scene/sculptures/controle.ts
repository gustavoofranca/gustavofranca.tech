import { overshoot, span } from "../kit";
import type { Sculpture } from ".";

const FLAT = Math.PI / 2;

// Checkpoint: um controle. Os analógicos seguem o ponteiro e os botões são apertados em
// sequência com a rolagem.
export const gamepad: Sculpture = {
  size: () => [11.6, 8.6],
  pitch: 0.62,
  yaw: -0.34,
  swing: 0.6,
  floor: null,
  build(kit, { scroll, time, lookX, lookY }) {
    kit.group({ y: 0.7 + Math.sin(time * 1.2) * 0.1, rz: 0.05 }, () => {
      // Corpo e punhos.
      kit.box(0, 0, 0, 8.6, 4.1, 1.7, "ink", { corner: 1.75, edge: 0.6 });
      for (const side of [-1, 1]) {
        kit.box(side * 3.35, -1.65, -0.08, 2.35, 4.9, 1.75, "ink", {
          corner: 1.15,
          edge: 0.72,
          rz: side * 0.3,
        });
        // Gatilhos.
        kit.box(side * 2.75, 2.02, -0.15, 2.3, 0.6, 1.1, "ruby", {
          corner: 0.28,
          edge: 0.2,
          rz: -side * 0.1,
        });
        // Analógicos.
        kit.group({ x: side * 1.45, y: -1.02, z: 0.86 }, () => {
          kit.disc(0, 0, 0, 1.72, 0.3, "stone", { edge: 0.1 });
          kit.group({ rx: -lookY * 0.35, ry: lookX * 0.35 }, () => {
            kit.disc(0, 0, 0.36, 0.7, 0.7, "ink");
            kit.disc(0, 0, 0.78, 1.32, 0.34, "ruby", { edge: 0.13 });
          });
        });
      }
      // Direcional.
      kit.group({ x: -2.95, y: 0.52, z: 0.92 }, () => {
        kit.box(0, 0, 0, 1.75, 0.6, 0.42, "paper", { edge: 0.11 });
        kit.box(0, 0, 0, 0.6, 1.75, 0.42, "paper", { edge: 0.11 });
      });
      // Quatro botões.
      const beat = scroll * 14 + time * 0.6;
      (
        [
          [0, 0.62, "ruby"],
          [0.62, 0, "paper"],
          [0, -0.62, "ruby"],
          [-0.62, 0, "paper"],
        ] as const
      ).forEach(([x, y, tone], index) => {
        const down = Math.floor(beat) % 4 === index ? 0.14 : 0;
        kit.disc(2.95 + x, 0.52 + y, 0.96 - down, 0.68, 0.46, tone, {
          edge: 0.13,
        });
      });
      // Marca do app: o anel aberto com o losango.
      const mark = overshoot(span(scroll, 0.12, 0.34));
      kit.group({ y: 0.86, z: 0.94, scale: 0.62 * mark }, () => {
        kit.ring(0, 0, 0, 0.92, 0.36, 0.36, 5, "paper", 0.72, 5.56);
        kit.box(0, 0, 0, 0.62, 0.62, 0.4, "ruby", { rz: FLAT / 2, edge: 0.1 });
      });
      for (const side of [-1, 1]) {
        kit.box(side * 0.36, -0.22, 0.86, 0.46, 0.17, 0.14, "stone", {
          corner: 0.08,
          edge: 0.05,
        });
      }
    });
  },
};
