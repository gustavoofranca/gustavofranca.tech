import { overshoot, span, type Kit } from "../kit";
import type { Sculpture } from ".";

const FLAT = Math.PI / 2;

function tree(kit: Kit, x: number, z: number, size: number, grow: number) {
  if (grow <= 0) return;
  kit.group({ x, y: -2.92, z, scale: size * grow }, () => {
    kit.disc(0, 0.35, 0, 0.28, 0.7, "ink", { rx: FLAT });
    kit.ball(0, 1.15, 0, 1.25, "ruby");
    kit.ball(0.12, 1.85, 0, 0.85, "ruby");
  });
}

// Conexão Metodista: uma igrejinha que se levanta do mapa na tela de um celular deitado.
export const chapel: Sculpture = {
  size: () => [10.2, 11.6],
  pitch: 0.42,
  yaw: -0.62,
  swing: 0.7,
  floor: -3.62,
  build(kit, { scroll, time }) {
    const up = (from: number) => overshoot(span(scroll, from, from + 0.2));
    // Celular deitado: moldura, tela, ruas do mapa.
    kit.box(0, -3.3, 0, 6.6, 9.4, 0.62, "ink", {
      rx: FLAT,
      corner: 0.95,
      edge: 0.2,
    });
    kit.box(0, -2.96, 0, 6, 8.7, 0.1, "paper", {
      rx: FLAT,
      corner: 0.7,
      edge: 0.04,
    });
    kit.box(0, -2.89, 2.45, 5.9, 0.5, 0.07, "stone", { rx: FLAT, edge: 0.03 });
    kit.box(1.95, -2.885, -0.9, 0.5, 6.6, 0.07, "stone", {
      rx: FLAT,
      edge: 0.03,
    });
    kit.box(0, -2.86, 3.72, 1.7, 0.16, 0.08, "ink", { rx: FLAT, corner: 0.08 });
    kit.group({ x: -0.55, y: -2.9, z: -0.7 }, () => {
      // Nave e telhado.
      const nave = up(0.1);
      kit.box(0, nave * 1.05, -0.5, 2.7, 2.1 * nave, 3.5, "paper", {
        edge: 0.1,
      });
      const roof = up(0.2);
      for (const side of [-1, 1]) {
        kit.box(
          side * 0.83,
          2.62 * roof + (1 - roof) * 6,
          -0.5,
          2.16 * Math.min(1, roof),
          0.34,
          4,
          "ruby",
          { rz: -side * 0.72, edge: 0.1 },
        );
      }
      for (const z of [-1.5, -0.4]) {
        kit.disc(1.36, 1.25 * nave, z, 0.72 * nave, 0.1, "ink", { ry: FLAT });
      }
      // Torre, sino e cruz.
      const tower = up(0.16);
      kit.box(0, 2 * tower, 1.55, 1.65, 4 * tower, 1.5, "paper", { edge: 0.1 });
      kit.box(0, 0.72 * tower, 2.3, 0.86, 1.44 * tower, 0.16, "ruby", {
        corner: 0.42,
        edge: 0.05,
      });
      kit.disc(0, 3.05 * tower, 2.3, 0.7 * tower, 0.14, "ink");
      const top = up(0.28);
      const drop = (1 - top) * 3;
      if (top > 0) {
        kit.box(0, 4.18 + drop, 1.55, 2, 0.36, 1.86, "ruby", { edge: 0.12 });
        kit.box(0, 4.62 + drop, 1.55, 1.25, 0.56, 1.15, "ruby", { edge: 0.14 });
        kit.box(0, 5.72 + drop, 1.55, 0.26, 1.7, 0.26, "ink", { edge: 0.07 });
        kit.box(0, 5.98 + drop, 1.55, 1.05, 0.26, 0.26, "ink", { edge: 0.07 });
      }
    });
    tree(kit, 2.72, -3.1, 0.82, up(0.24));
    tree(kit, -2.35, 1.35, 0.7, up(0.28));
    tree(kit, 2.68, 0.6, 0.62, up(0.32));
    // Alfinete do mapa, boiando sobre a rua.
    const pin = up(0.34);
    if (pin > 0) {
      const float = Math.sin(time * 2) * 0.12;
      kit.group({ x: 1.95, y: -2.8 + float, z: 2.5, scale: pin }, () => {
        kit.rod(0, 0.2, 0, 1, 0, 0.16, "ink");
        kit.ball(0, 1.6, 0, 1.15, "ruby");
        kit.ball(0, 1.62, 0.42, 0.5, "paper");
      });
    }
  },
};
