import type { Sculpture } from ".";

const FLAT = Math.PI / 2;

// O robô que acompanha o ponteiro com a cabeça e os olhos, e acena.
export const robot: Sculpture = {
  size: () => [8.6, 10.6],
  pitch: 0.1,
  yaw: -0.38,
  swing: 0.5,
  floor: -4.95,
  build(kit, { time, lookX, lookY, scroll }) {
    const breathe = Math.sin(time * 1.7) * 0.06;
    // Pés e pernas.
    for (const side of [-1, 1]) {
      kit.box(side * 0.95, -4.62, 0.25, 1.35, 0.66, 2, "ruby", {
        corner: 0.3,
        edge: 0.28,
      });
      kit.disc(side * 0.95, -3.9, 0, 0.62, 1, "ink", { rx: FLAT });
    }
    kit.group({ y: breathe }, () => {
      // Tronco.
      kit.box(0, -2.05, 0, 3.7, 2.9, 2.5, "paper", { corner: 0.85, edge: 0.5 });
      kit.box(0, -1.95, 1.24, 2.1, 1.35, 0.24, "ink", {
        corner: 0.32,
        edge: 0.1,
      });
      // Três luzes no peito: acendem com a rolagem.
      [-0.58, 0, 0.58].forEach((x, index) => {
        const on = scroll > 0.28 + index * 0.1;
        kit.disc(x, -1.95, 1.38, 0.36, 0.16, on ? "ruby" : "stone");
      });
      kit.disc(0, -0.42, 0, 1.1, 0.6, "ink", { rx: FLAT });
      // Braço apoiado.
      kit.ball(-2.05, -1.2, 0, 1, "ink");
      kit.group({ x: -2.25, y: -1.35, rz: -0.28 }, () => {
        kit.rod(0, -0.35, 0, -1.65, 0, 0.72, "paper");
        kit.ball(0, -2.25, 0.05, 0.86, "ruby");
      });
      // Braço que acena.
      kit.ball(2.05, -1.2, 0, 1, "ink");
      kit.group({ x: 2.25, y: -1.1, rz: -0.75 }, () => {
        kit.rod(0, 0.2, 0, 1.1, 0, 0.72, "paper");
        kit.group({ y: 1.45, rz: 0.62 + Math.sin(time * 5) * 0.2 }, () => {
          kit.rod(0, 0.2, 0, 1.1, 0, 0.66, "paper");
          kit.ball(0, 1.75, 0, 0.92, "ruby");
        });
      });
      // Cabeça: gira para o ponteiro.
      kit.group(
        {
          y: 1.62,
          ry: 0.32 + lookX * 0.62,
          rx: -lookY * 0.34,
          rz: -lookX * 0.06,
        },
        () => {
          kit.box(0, 0, 0, 5, 3.5, 3.5, "paper", { corner: 1.15, edge: 0.62 });
          kit.box(0, -0.02, 1.68, 4.05, 2.3, 0.34, "ink", {
            corner: 0.78,
            edge: 0.14,
          });
          const blink = time % 4.2 < 0.13 ? 0.12 : 1;
          for (const side of [-1, 1]) {
            kit.box(
              side * 0.86 + lookX * 0.24,
              0.06 + lookY * 0.2,
              1.88,
              0.62,
              1.1 * blink,
              0.16,
              "ruby",
              { corner: 0.31, edge: 0.07 },
            );
            kit.disc(side * 2.62, 0, 0, 1.5, 0.5, "ruby", {
              ry: FLAT,
              edge: 0.16,
            });
          }
          kit.rod(0, 1.7, 0, 2.55, 0, 0.2, "ink");
          kit.ball(0, 2.85, 0, 0.66, "ruby");
        },
      );
    });
  },
};
