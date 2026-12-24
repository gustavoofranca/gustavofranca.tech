import { mix, smooth, span } from "../kit";
import type { Sculpture } from ".";

const BARS = [2, 3, 2, 4, 5, 6];

// Lumina: um gráfico feito de dados empilhados e a lupa que passa conferindo cada coluna.
// O que ela já conferiu fica rubi.
export const lens: Sculpture = {
  size: () => [11.4, 10.2],
  pitch: 0.24,
  yaw: -0.42,
  swing: 0.55,
  floor: -4.3,
  build(kit, { scroll, time }) {
    const pass = smooth(span(scroll, 0.24, 0.74));
    const at = mix(-3.9, 3.9, pass);
    kit.box(0, -4.05, 0, 10.2, 0.5, 3.2, "paper", { corner: 0.24, edge: 0.18 });
    BARS.forEach((blocks, column) => {
      const x = (column - 2.5) * 1.56;
      const seen = at > x - 0.2;
      for (let i = 0; i < blocks; i += 1) {
        const rise = smooth(
          span(scroll, 0.04 + column * 0.02, 0.24 + i * 0.02),
        );
        kit.box(
          x,
          mix(-3.75, -3.2 + i * 1.18, rise),
          0,
          1.24,
          1.1,
          1.5,
          seen ? "ruby" : "paper",
          { corner: 0.2, edge: 0.15 },
        );
      }
    });
    kit.group(
      {
        x: at,
        y: mix(-0.9, 1.5, pass) + Math.sin(time * 1.3) * 0.12,
        z: 2.1,
        rz: mix(0.14, -0.1, pass),
      },
      () => {
        kit.ring(0, 0, 0, 1.78, 0.52, 0.62, 8, "stone");
        kit.group({ rz: -0.72 }, () => {
          kit.box(0, -2.3, 0, 0.5, 0.6, 0.5, "stone");
          kit.box(0, -3.6, 0, 0.82, 2.2, 0.82, "ruby", {
            corner: 0.36,
            edge: 0.34,
          });
        });
      },
    );
  },
};
