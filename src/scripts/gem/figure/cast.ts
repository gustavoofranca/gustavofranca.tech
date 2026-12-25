import { act } from "../act";
import { readColor } from "../page";
import { BACK, EYE, type Backdrop, type GemFrame, type Rgb } from "../renderer";
import { OUTLINE } from "../cut";
import { Actor, WAVE, type Scene } from "./actor";
import { loadFigure } from "./load";
import { buildProps } from "./props";
import { createFigure } from "./renderer";
import type { Vec3 } from "./rig";

// Põe o boneco na página: no palco da história, onde ele segura a pedra, e no fim, onde
// acena. Lê onde o lugar dele está na janela, pede a cena ao ator e a entrega pintada.

export interface Stand {
  // A pedra em unidades da cena.
  x: number;
  y: number;
  z: number;
  size: number;
  turn: Vec3;
  cut: number;
  // Força da sombra dela na página.
  shade: number;
}

export interface Showing {
  // A parada do rubi que está com ele, e o lugar da pedra; nulos se ela segue sozinha.
  stop: HTMLElement | null;
  gem: Stand | null;
  // Meio do corpo na janela, em px, para saber a cor da página em volta.
  center: readonly [x: number, y: number];
  // No meio de um gesto: o quadro não pode dormir.
  busy: boolean;
  // `gem` é o quadro da pedra: a luz dela cai nele.
  paint(gem: GemFrame, ground: Rgb, night: number, spark: number): Backdrop;
}

export interface Moment {
  width: number;
  height: number;
  dt: number;
  clock: number;
  pointer: { x: number; y: number; known: boolean };
}

export interface Cast {
  resize(aspect: number): void;
  play(moment: Moment): Showing | null;
}

const bytes = (css: string): [number, number, number] => {
  const [r, g, b] = readColor(css);
  const back = (n: number) => Math.round(n ** (1 / 2.2) * 255);
  return [back(r), back(g), back(b)];
};

// O que está escrito na caixa, com a letra do site. Branco no preto: o shader usa a máscara.
function writeLabel(face: HTMLElement): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 360;
  const pen = canvas.getContext("2d")!;
  const style = getComputedStyle(face);
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.fillStyle = "#fff";
  const size = 104;
  pen.font = `700 ${size}px ${style.fontFamily}`;
  pen.letterSpacing = `${-0.045 * size}px`;
  const lines = face.textContent.trim().split(/\s+/);
  lines.forEach((line, i) => {
    const y = canvas.height - 44 - (lines.length - 1 - i) * size * 0.92;
    pen.fillText(line, 38, y);
  });
  return canvas;
}

export async function startCast(
  gl: WebGL2RenderingContext,
  { small }: { small: boolean },
): Promise<Cast> {
  const files = await loadFigure();
  const face = document.querySelector<HTMLElement>(
    '[data-story] .box-wall[data-side="front"]',
  )!;
  const token = (name: string) =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  // Uma cor escrita de qualquer jeito vira rgb() quando o navegador a aplica.
  const probe = document.createElement("i");
  document.body.append(probe);
  const color = (name: string) => {
    probe.style.color = token(name);
    return bytes(getComputedStyle(probe).color);
  };
  const colors = {
    box: color("--box-in"),
    lining: color("--ruby"),
    stand: color("--box-in"),
    handle: color("--box-front"),
    metal: color("--box-in-dark"),
  };
  // Mais escura que a do site: a luz da cena a devolve à cor certa.
  probe.style.color = token("--ruby");
  const ruby = readColor(getComputedStyle(probe).color);
  probe.remove();
  const figure = await createFigure(gl, files, {
    eye: EYE,
    back: BACK,
    shadow: small ? 1024 : 2048,
    most: small ? 1600 : 2200,
    label: writeLabel(face),
    ink: [ruby[0] / 2, ruby[1] / 2, ruby[2] / 2],
    props: buildProps(files.data.bones.length, colors),
  });
  const actor = new Actor(files.data);

  // O lugar do aceno: a base e a altura dele, no capítulo que o corta embaixo.
  const hello = document.querySelector<HTMLElement>("[data-figure]");
  const chapter = hello?.closest<HTMLElement>("[data-chapter]");
  let wave = { at: 0, fresh: true };
  let near = false;
  let tapped = false;
  hello?.addEventListener("pointerdown", () => (tapped = true), {
    passive: true,
  });

  return {
    resize(aspect) {
      const { width, height } = gl.canvas;
      figure.resize(width, height, aspect);
    },

    play(moment) {
      const shown = tell(moment) ?? greet(moment);
      if (!shown) figure.rest();
      return shown;
    },
  };

  // Onde ele olha, contado da cabeça dele.
  function gazeFrom(mark: DOMRect, { width, height, pointer }: Moment) {
    const unit = 2 / height;
    const head = mark.top + mark.height * 0.2;
    return pointer.known
      ? ([
          pointer.x * (width / height) - (mark.left - width / 2) * unit,
          pointer.y - (height / 2 - head) * unit,
        ] as const)
      : null;
  }

  // Na história do rubi, com a pedra nas mãos.
  function tell(moment: Moment): Showing | null {
    const { width, height, dt, clock } = moment;
    const now = act();
    if (!now) return null;
    const stage = now.stage.getBoundingClientRect();
    if (stage.bottom <= 0 || stage.top >= height) return null;
    const mark = now.mark.getBoundingClientRect();
    const unit = 2 / height;
    const scene: Scene = actor.play(
      {
        time: now.time,
        clock,
        width: stage.width / mark.height,
        look: gazeFrom(mark, moment),
      },
      dt,
    );
    const tall = mark.height * scene.zoom;
    const size = tall * unit;
    const footX = (mark.left - width / 2) * unit;
    const footY = (height / 2 - mark.top - scene.top * tall) * unit;
    const { gem } = scene;
    const stand: Stand = {
      x: footX + gem.at[0] * size,
      y: footY + gem.at[1] * size,
      z: gem.at[2] * size,
      size: (gem.tall * size) / (2 * OUTLINE.height),
      turn: gem.turn,
      cut: gem.cut,
      shade: 0.25 + gem.free * 0.75,
    };

    // A área de toque da pedra vai junto com ela.
    const close = EYE / (EYE - stand.z);
    const px = width / 2 + (stand.x * close) / unit - stage.left;
    const py = height / 2 - (stand.y * close) / unit - stage.top;
    const { offsetLeft, offsetTop, offsetHeight } = now.gem;
    now.gem.style.transform = `translate3d(${px - offsetLeft}px, ${py - offsetTop}px, 0) scale(${(gem.tall * tall * close) / offsetHeight})`;

    const end = now.section.getBoundingClientRect().bottom;
    return {
      stop: now.gem,
      gem: stand,
      center: [mark.left, mark.top + mark.height / 2],
      busy: false,
      paint: painter([footX, footY, 0, size], scene.feet, scene.strikes, {
        clip: [1 - stage.bottom / height, 1 - stage.top / height],
        edge: [1 - (end - now.cut) / height, now.cut / height],
      }),
    };
  }

  // No fim da página, acenando ao lado de "Vamos conversar".
  function greet(moment: Moment): Showing | null {
    const { height, width, dt, clock, pointer } = moment;
    if (!hello || !chapter) return null;
    const mark = hello.getBoundingClientRect();
    const stage = chapter.getBoundingClientRect();
    if (stage.bottom <= 0 || mark.top >= height || mark.height === 0) {
      wave = { at: 0, fresh: true };
      return null;
    }
    // Espera o rosto entrar na janela para acenar.
    if (mark.top + mark.height * 0.4 < height) wave.at += dt;
    const over =
      pointer.known &&
      Math.abs((pointer.x / 2 + 0.5) * width - mark.left) < mark.height * 0.2 &&
      (0.5 - pointer.y / 2) * height > mark.top;
    if ((over && !near) || tapped) {
      if (wave.at >= WAVE) wave = { at: 0, fresh: false };
      tapped = false;
    }
    near = over;
    actor.greet(
      {
        clock,
        look: gazeFrom(mark, moment),
        wave: wave.at,
        fresh: wave.fresh,
      },
      dt,
    );
    const unit = 2 / height;
    const size = mark.height * unit;
    const place = [
      (mark.left - width / 2) * unit,
      (height / 2 - mark.bottom) * unit,
      0,
      size,
    ] as const;
    return {
      stop: null,
      gem: null,
      center: [mark.left, mark.top + mark.height / 2],
      busy: wave.at > 0 && wave.at < WAVE,
      paint: painter(place, actor.feet(), -1, {
        clip: [1 - stage.bottom / height, 1],
        // Embaixo dele vem o rodapé, sem corte em ângulo.
        edge: [-1, 0],
      }),
    };
  }

  function painter(
    place: readonly [number, number, number, number],
    marks: Float32Array,
    strikes: number,
    frame: Pick<Backdrop, "clip" | "edge">,
  ): Showing["paint"] {
    const [footX, , , size] = place;
    const feet = marks.map((v, i) => v * size + (i % 4 === 0 ? footX : 0));
    return (gem, ground, night, spark) => ({
      ...figure.draw({
        bones: actor.bones,
        place,
        light: gem.light,
        ground,
        night,
        ruby: [gem.x, gem.y, gem.z, gem.fade * gem.size * OUTLINE.width],
        glow: gem.fade * (0.06 + gem.cut * 0.3 + spark * 1.2),
        feet,
        strikes,
      }),
      ...frame,
    });
  }
}
