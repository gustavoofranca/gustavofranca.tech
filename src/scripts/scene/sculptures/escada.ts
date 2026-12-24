import { mix } from "../kit";
import type { Sculpture } from ".";

// Trajetória: um degrau por etapa, e a bola que pula para o degrau que está sendo lido.
export const stairs: Sculpture = {
  size: () => [10.6, 9.4],
  pitch: 0.36,
  yaw: -0.52,
  swing: 0.3,
  floor: -3.9,
  build(kit, { step, steps, time }) {
    const wide = 8.6 / steps;
    const rise = 5 / steps;
    const topOf = (i: number) => -3.9 + rise * (i + 1);
    for (let i = 0; i < steps; i += 1) {
      const x = (i - (steps - 1) / 2) * wide;
      const passed = step > i - 0.35;
      // Cada degrau é uma coluna de blocos.
      for (let level = 0; level <= i; level += 1) {
        const top = level === i;
        kit.box(
          x,
          -3.9 + rise * (level + 0.5),
          0,
          wide - 0.07,
          rise - 0.06,
          3.3,
          top && passed ? "ruby" : level % 2 ? "stone" : "paper",
          { corner: 0.18, edge: 0.13 },
        );
      }
    }
    // Bandeira no último degrau.
    const last = ((steps - 1) / 2) * wide;
    kit.rod(
      last + 0.4,
      topOf(steps - 1),
      last + 0.4,
      topOf(steps - 1) + 2.7,
      -1,
      0.17,
      "ink",
    );
    kit.box(last - 0.48, topOf(steps - 1) + 2.3, -1, 1.6, 1, 0.14, "ruby", {
      ry: Math.sin(time * 2) * 0.16,
      edge: 0.05,
    });
    const from = Math.min(steps - 1, Math.max(0, Math.floor(step)));
    const to = Math.min(steps - 1, from + 1);
    const t = Math.min(1, Math.max(0, step - from));
    const size = 1.16;
    kit.ball(
      mix((from - (steps - 1) / 2) * wide, (to - (steps - 1) / 2) * wide, t),
      mix(topOf(from), topOf(to), t) +
        size / 2 +
        Math.sin(Math.PI * t) * 1.5 +
        Math.abs(Math.sin(time * 2.4)) * 0.12,
      0.55,
      size,
      "ink",
    );
  },
};
