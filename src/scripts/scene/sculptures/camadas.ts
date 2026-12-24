import { clamp01, mix, smooth, type Kit, type Tone } from "../kit";
import type { Sculpture } from ".";

const FLAT = Math.PI / 2;
const GAP = 1.42;

// O relevo de cada camada, da de cima para a de baixo, na ordem de stack.json.
const RELIEFS: readonly ((kit: Kit, tone: Tone) => void)[] = [
  // Front-end: janela com botões e colunas.
  (kit, tone) => {
    kit.box(0, 0, -1.25, 5, 0.16, 0.6, tone);
    kit.box(-1.5, 0, 0.5, 2, 0.16, 2, tone);
    kit.box(1.1, 0, 0.05, 2.8, 0.16, 1.1, tone);
    kit.box(1.1, 0, 1.15, 2.8, 0.16, 0.7, tone);
  },
  // Back-end: módulos ligados.
  (kit, tone) => {
    for (const x of [-1.8, 0, 1.8]) kit.box(x, 0.06, 0, 1.2, 0.3, 1.9, tone);
    kit.box(0, 0, 0, 4.4, 0.12, 0.24, tone);
  },
  // Inteligência artificial: uma rede de nós.
  (kit, tone) => {
    [-1.9, 0, 1.9].forEach((x, column) => {
      for (const z of column === 1 ? [-1.2, 0, 1.2] : [-0.65, 0.65]) {
        kit.ball(x, 0.1, z, 0.62, tone);
      }
    });
  },
  // CMS: páginas lado a lado.
  (kit, tone) => {
    for (const x of [-1.65, 0, 1.65]) {
      kit.box(x, 0, 0, 1.3, 0.16, 2.6, tone);
    }
  },
  // Dados: três discos.
  (kit, tone) => {
    for (const x of [-1.75, 0, 1.75]) {
      kit.disc(x, 0.05, 0, 1.4, 0.3, tone, { rx: FLAT });
    }
  },
  // Infraestrutura: gavetas de servidor.
  (kit, tone) => {
    for (const z of [-1.05, 0, 1.05]) kit.box(0, 0.02, z, 4.8, 0.22, 0.7, tone);
  },
];

// Stack: uma placa por área. A que está sendo lida sai da pilha e fica rubi.
export const stack: Sculpture = {
  size: () => [10.4, 11],
  pitch: 0.5,
  yaw: -0.66,
  swing: 0.35,
  floor: -4.7,
  build(kit, { step, steps, scroll, time }) {
    const open = smooth(clamp01(scroll * 4));
    for (let i = 0; i < steps; i += 1) {
      const near = smooth(clamp01(1 - Math.abs(step - i)));
      const on = near > 0.5;
      const y = ((steps - 1) / 2 - i) * mix(0.8, GAP, open);
      kit.group(
        {
          x: near * 1.15,
          y: y + Math.sin(time * 1.2 + i) * 0.04,
          z: near * 0.9,
        },
        () => {
          kit.box(
            0,
            0,
            0,
            6.4,
            0.62,
            4.4,
            on ? "ruby" : i % 2 ? "stone" : "paper",
            {
              corner: 0.24,
              edge: 0.15,
            },
          );
          kit.group({ y: 0.36 }, () =>
            RELIEFS[i % RELIEFS.length]?.(kit, on ? "paper" : "ink"),
          );
        },
      );
    }
  },
};
