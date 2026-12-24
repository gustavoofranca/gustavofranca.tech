// Roda dentro do navegador (scripts/scene/stills.mjs): desenha uma escultura parada com o
// mesmo motor do site, do tamanho exato dela e com 12% de folga em volta para a sombra.
import { createRenderer } from "../../src/scripts/scene/gl";
import {
  emptyPiece,
  Kit,
  type Rgb,
  type Tones,
} from "../../src/scripts/scene/kit";
import { floorOf, poseOne, spotOf } from "../../src/scripts/scene/pose";
import {
  SCULPTURES,
  type Moment,
  type SculptureName,
} from "../../src/scripts/scene/sculptures";

const MARGIN = 0.12;

export interface Still {
  scene: SculptureName;
  ground: Rgb;
  moment: Moment;
  tones: Tones;
  // Largura da escultura, em px (sem a folga).
  width: number;
}

declare global {
  interface Window {
    drawStill(still: Still): { width: number; height: number } | null;
  }
}

window.drawStill = ({ scene, ground, moment, tones, width }) => {
  document.querySelector("canvas")?.remove();
  const canvas = document.createElement("canvas");
  document.body.append(canvas);
  const sculpture = SCULPTURES[scene];
  const [w, h] = sculpture.size(moment);
  const height = Math.round((width * h) / w);
  // Quadro maior que o recorte: a perspectiva fica parecida com a da página.
  const view = {
    width: Math.round(width * (1 + 2 * MARGIN)),
    height: Math.round(height * (1 + 2 * MARGIN)),
  };
  canvas.style.cssText = `display:block;width:${view.width}px;height:${view.height}px`;
  const renderer = createRenderer(canvas, 72, 2048);
  if (!renderer) return null;
  renderer.resize(view.width, view.height, 1);
  const pieces = Array.from({ length: 72 }, emptyPiece);
  const act = {
    sculpture,
    moment,
    kit: new Kit(72, tones),
    spot: {
      ...spotOf(
        {
          left: (view.width - width) / 2,
          top: (view.height - height) / 2,
          width,
          height,
        },
        view,
      ),
      dragX: 0,
      dragY: 0,
    },
  };
  renderer.draw(pieces, poseOne(act, pieces), ground, floorOf(act, 0.36));
  return view;
};
