import {
  emptyPiece,
  Kit,
  mix,
  multiply,
  smooth,
  span,
  turn,
  type Rgb,
  type Tone,
  type Tones,
} from "./kit";
import { createRenderer, EYE } from "./gl";
import {
  floorOf,
  poseArrive,
  poseBetween,
  poseOne,
  spotOf,
  type Act,
} from "./pose";
import { isSculpture, SCULPTURES, type Moment } from "./sculptures";

// Liga a página à cena. O HTML diz onde cada escultura fica ([data-scene]) e o CSS manda no
// tamanho; aqui só se lê a posição desses lugares e se monta a peça certa em cada quadro.

// Peças de uma escultura; no celular duas aparecem ao mesmo tempo.
const POOL = 72;
// Abaixo desta largura o palco fica em cima do texto (chapters.css): voando de um palco ao
// outro as peças passariam por trás da leitura, então cada escultura se monta no lugar.
const STACKED = 900;
// Sem ninguém mexer por este tempo (ms), a cena vai parando até dormir: nada se mexe
// sozinho por mais de 5 s (WCAG 2.2.2) e a bateria agradece.
const REST_AFTER = 2600;
const REACH = 0.3;

interface Stage {
  element: HTMLElement;
  chapter: HTMLElement;
  name: keyof typeof SCULPTURES;
  word: string;
  tone: Tone;
  paint: Tone | null;
  items: HTMLElement[];
  // Item em destaque, já suavizado.
  step: number;
  dragX: number;
  dragY: number;
  ground: Rgb;
}

const toLinear = (n: number) => (n / 255) ** 2.2;

// Lê a cor pelo navegador: aceita qualquer formato que o token use.
function readColor(value: string): Rgb {
  const parts = value.match(/[\d.]+/g)?.map(Number) ?? [];
  const [r = 255, g = 255, b = 255] = parts;
  return [toLinear(r), toLinear(g), toLinear(b)];
}

function readTones(): Tones {
  const probe = document.createElement("span");
  document.body.append(probe);
  const read = (tone: Tone) => {
    probe.style.color = `var(--piece-${tone})`;
    return readColor(getComputedStyle(probe).color);
  };
  const tones: Tones = {
    ruby: read("ruby"),
    deep: read("deep"),
    ink: read("ink"),
    paper: read("paper"),
    stone: read("stone"),
  };
  probe.remove();
  return tones;
}

function findStages(): Stage[] {
  return [...document.querySelectorAll<HTMLElement>("[data-scene]")].flatMap(
    (element) => {
      const { scene = "", word = "", tone, paint } = element.dataset;
      const chapter = element.closest<HTMLElement>("[data-chapter]");
      if (!isSculpture(scene) || !chapter) return [];
      return {
        element,
        chapter,
        name: scene,
        word,
        tone: (tone as Tone | undefined) ?? "ruby",
        paint: (paint as Tone | undefined) ?? null,
        items: [...chapter.querySelectorAll<HTMLElement>("[data-scene-step]")],
        step: 0,
        dragX: 0,
        dragY: 0,
        ground: readColor(
          getComputedStyle(chapter.querySelector("[data-ground]") ?? chapter)
            .backgroundColor,
        ),
      };
    },
  );
}

export function startScene(onLost: () => void): (() => void) | null {
  const stages = findStages();
  if (stages.length === 0) return null;

  const canvas = document.createElement("canvas");
  canvas.className = "scene";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const small = matchMedia("(max-width: 767px)").matches;
  const renderer = createRenderer(canvas, POOL * 2, small ? 1024 : 2048);
  if (!renderer) {
    canvas.remove();
    return null;
  }

  const tones = readTones();
  const kits = [new Kit(POOL, tones), new Kit(POOL, tones)] as const;
  const pieces = Array.from({ length: POOL * 2 }, emptyPiece);
  const spare = [emptyPiece(), emptyPiece()] as const;
  // Quanto cada peça está fora do lugar (empurrada pelo mouse ou pelo clique) e pintada.
  const loose = pieces.map(() => ({
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    paint: 0,
  }));

  const size = { width: 1, height: 1 };
  let ratio = Math.min(devicePixelRatio, small ? 2 : 1.75);
  function resize() {
    size.width = canvas.clientWidth;
    size.height = canvas.clientHeight;
    renderer!.resize(size.width, size.height, ratio);
    wake();
  }

  const pointer = { x: 0, y: 0, inside: false, fine: false };
  const look = { x: 0, y: 0 };
  let hovered: { stage: Stage; index: number } | null = null;
  let drag: { stage: Stage; id: number; x: number; y: number } | null = null;
  let current = stages[0]!;
  let time = 0;
  let energy = 1;
  let lastInput = performance.now();
  let lastFrame = 0;
  let frame = 0;
  let slow = 0;

  function wake() {
    lastInput = performance.now();
    if (!frame) {
      lastFrame = 0;
      frame = requestAnimationFrame(tick);
    }
  }

  // Item que está na altura da leitura, ou o que a pessoa aponta.
  function stepOf(stage: Stage): number {
    if (hovered?.stage === stage) return hovered.index;
    const line = size.height * 0.46;
    let step = 0;
    stage.items.forEach((item, index) => {
      if (item.getBoundingClientRect().top <= line) step = index;
    });
    return step;
  }

  function actOf(stage: Stage, kit: Kit, rect: DOMRect, dt: number): Act {
    const chapter = stage.chapter.getBoundingClientRect();
    if (stage.items.length > 0) {
      const target = stepOf(stage);
      stage.step += (target - stage.step) * (1 - Math.exp(-dt * 7));
      if (Math.abs(target - stage.step) > 0.004) lastInput = performance.now();
      stage.items.forEach((item, index) => {
        item.toggleAttribute("data-current", index === target);
      });
    }
    const travel = size.height + chapter.height;
    const moment: Moment = {
      scroll: span(size.height - chapter.top, 0, travel),
      time,
      lookX: look.x,
      lookY: look.y,
      step: stage.step,
      steps: Math.max(1, stage.items.length),
      // O mesmo corte da imagem parada (Stage.astro).
      tall: size.width <= size.height,
      word: stage.word,
      tone: stage.tone,
    };
    return {
      sculpture: SCULPTURES[stage.name],
      kit,
      moment,
      spot: {
        ...spotOf(rect, size),
        dragX: stage.dragX,
        dragY: stage.dragY,
      },
    };
  }

  // Empurrão do mouse, volta em mola e tinta.
  function disturb(count: number, stage: Stage, dt: number): boolean {
    let moving = false;
    const wx = (pointer.x - size.width / 2) * (2 / size.height);
    const wy = (size.height / 2 - pointer.y) * (2 / size.height);
    const paint = stage.paint ? tones[stage.paint] : null;
    for (let i = 0; i < count; i += 1) {
      const p = pieces[i]!;
      const off = loose[i]!;
      let tx = 0;
      let ty = 0;
      let tz = 0;
      if (pointer.inside && !drag) {
        // O raio do ponteiro, na profundidade desta peça.
        const depth = (EYE - p.z) / EYE;
        const dx = p.x - wx * depth;
        const dy = p.y - wy * depth;
        const reach = REACH + Math.max(p.hx, p.hy) * 0.5;
        const far = Math.hypot(dx, dy);
        if (far < reach) {
          const push = (1 - far / reach) ** 2;
          const way = Math.max(far, 0.02);
          tx = (dx / way) * push * 0.1;
          ty = (dy / way) * push * 0.1;
          tz = -push * 0.26;
          if (push > 0.16) off.paint = 1;
        }
      }
      off.vx += ((tx - off.x) * 130 - off.vx * 13) * dt;
      off.vy += ((ty - off.y) * 130 - off.vy * 13) * dt;
      off.vz += ((tz - off.z) * 130 - off.vz * 13) * dt;
      off.x += off.vx * dt;
      off.y += off.vy * dt;
      off.z += off.vz * dt;
      const speed = Math.abs(off.vx) + Math.abs(off.vy) + Math.abs(off.vz);
      if (speed > 0.004) moving = true;
      p.x += off.x;
      p.y += off.y;
      p.z += off.z;
      const lean = multiply(turn(-off.y * 2.4, off.x * 2.4, off.x * 1.4), [
        p.qx,
        p.qy,
        p.qz,
        p.qw,
      ]);
      [p.qx, p.qy, p.qz, p.qw] = lean;
      if (off.paint > 0) {
        off.paint = Math.max(0, off.paint - dt * 0.4);
        if (off.paint > 0) moving = true;
        if (paint) {
          const k = smooth(Math.min(1, off.paint * 2.2));
          p.red = mix(p.red, paint[0], k);
          p.green = mix(p.green, paint[1], k);
          p.blue = mix(p.blue, paint[2], k);
        }
      }
    }
    return moving;
  }

  // Se o computador não dá conta, desenha com menos pontos em vez de engasgar.
  function pace(dt: number) {
    slow = dt > 0.03 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow < 14 || ratio <= 0.75) return;
    slow = 0;
    ratio = Math.max(0.75, ratio * 0.75);
    renderer!.resize(size.width, size.height, ratio);
  }

  function tick(now: number) {
    frame = 0;
    const dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 0.016;
    if (lastFrame) pace((now - lastFrame) / 1000);
    lastFrame = now;

    const awake = now - lastInput < REST_AFTER || drag !== null;
    energy +=
      ((awake ? 1 : 0) - energy) * (1 - Math.exp(-dt * (awake ? 8 : 1.6)));
    time += dt * energy;

    const wx = pointer.fine ? (pointer.x / size.width) * 2 - 1 : 0;
    const wy = pointer.fine ? 1 - (pointer.y / size.height) * 2 : 0;
    const ease = 1 - Math.exp(-dt * 7);

    // A última escultura cujo lugar já começou a entrar pela base da janela.
    const rects = stages.map((stage) => stage.element.getBoundingClientRect());
    let index = 0;
    rects.forEach((rect, i) => {
      if (rect.top < size.height) index = i;
    });
    // Do nome para a primeira escultura o voo vale em qualquer tela: é a abertura.
    const stacked = size.width < STACKED && index > 1;
    const inside = size.height - rects[index]!.top;
    const entry =
      index === 0
        ? 1
        : stacked
          ? span(inside, rects[index]!.height * 0.2, rects[index]!.height * 1.1)
          : span(inside, 0, size.height * 0.72);
    const stage = stages[index]!;
    if (entry > 0.5 || index === 0) current = stage;
    else current = stages[index - 1]!;

    // O olhar é relativo ao objeto: o robô encara o ponteiro de onde ele estiver.
    const face = rects[stages.indexOf(current)]!;
    const fx = ((face.left + face.width / 2) / size.width) * 2 - 1;
    const fy = 1 - ((face.top + face.height / 2) / size.height) * 2;
    look.x +=
      ((pointer.fine ? Math.max(-1, Math.min(1, wx - fx)) : 0) - look.x) * ease;
    look.y +=
      ((pointer.fine ? Math.max(-1, Math.min(1, wy - fy)) : 0) - look.y) * ease;

    for (const one of stages) {
      if (drag?.stage === one) continue;
      one.dragX *= Math.exp(-dt * 2.4);
      one.dragY *= Math.exp(-dt * 2.4);
    }

    let count: number;
    let ground = stage.ground;
    let floor;
    const act = actOf(stage, kits[1], rects[index]!, dt);
    if (entry >= 1) {
      count = poseOne(act, pieces);
      floor = floorOf(act, 0.36);
    } else if (stacked) {
      const before = stages[index - 1]!;
      const from = actOf(before, kits[0], rects[index - 1]!, dt);
      const leaving = rects[index - 1]!.bottom > -40;
      count = leaving ? poseOne(from, pieces) : 0;
      count += poseArrive(act, entry, pieces, count);
      floor =
        leaving && entry < 0.6
          ? floorOf(from, 0.36 * (1 - span(entry, 0.2, 0.6)))
          : floorOf(act, 0.36 * span(entry, 0.7, 1));
      if (leaving && entry < 0.6) ground = before.ground;
    } else {
      const before = stages[index - 1]!;
      const from = actOf(before, kits[0], rects[index - 1]!, dt);
      const k = smooth(entry);
      count = poseBetween(from, act, k, pieces, spare[0], spare[1]);
      ground = [
        mix(before.ground[0], stage.ground[0], k),
        mix(before.ground[1], stage.ground[1], k),
        mix(before.ground[2], stage.ground[2], k),
      ];
      floor =
        k < 0.5
          ? floorOf(from, 0.36 * (1 - span(k, 0, 0.3)))
          : floorOf(act, 0.36 * span(k, 0.75, 1));
    }
    const moving = disturb(count, current, dt);

    const top = rects[index]!;
    const visible =
      entry < 1 || (top.bottom > -40 && top.top < size.height + 40);
    renderer!.draw(pieces, visible ? count : 0, ground, visible ? floor : null);

    const turning = stages.some(
      (one) => Math.abs(one.dragX) + Math.abs(one.dragY) > 0.002,
    );
    if (visible && (energy > 0.01 || moving || turning || drag)) {
      frame = requestAnimationFrame(tick);
    } else lastFrame = 0;
  }

  const abort = new AbortController();
  const quiet = { signal: abort.signal, passive: true };
  addEventListener("scroll", wake, quiet);
  addEventListener("resize", resize, quiet);
  addEventListener(
    "pointermove",
    (event) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.fine = event.pointerType !== "touch";
      pointer.inside = pointer.fine || drag !== null;
      if (drag?.id === event.pointerId) {
        const { stage } = drag;
        stage.dragY += ((event.clientX - drag.x) / size.width) * 5;
        if (pointer.fine) {
          stage.dragX = Math.max(
            -0.9,
            Math.min(
              0.9,
              stage.dragX + ((event.clientY - drag.y) / size.height) * 3,
            ),
          );
        }
        drag.x = event.clientX;
        drag.y = event.clientY;
      }
      wake();
    },
    quiet,
  );
  document.documentElement.addEventListener(
    "pointerleave",
    () => (pointer.inside = false),
    quiet,
  );

  for (const stage of stages) {
    let start = { x: 0, y: 0 };
    stage.element.addEventListener(
      "pointerdown",
      (event) => {
        if (event.button !== 0) return;
        start = { x: event.clientX, y: event.clientY };
        drag = { stage, id: event.pointerId, ...start };
        stage.element.setPointerCapture(event.pointerId);
        wake();
      },
      quiet,
    );
    // Clique curto: a escultura estoura e se junta de novo.
    stage.element.addEventListener(
      "pointerup",
      (event) => {
        const still =
          Math.hypot(event.clientX - start.x, event.clientY - start.y) < 6;
        if (drag && still) burst(event.clientX, event.clientY);
      },
      quiet,
    );
    for (const type of ["pointerup", "pointercancel"] as const) {
      stage.element.addEventListener(type, () => (drag = null), quiet);
    }
    stage.items.forEach((item, index) => {
      item.addEventListener(
        "pointerenter",
        (event) => {
          if (event.pointerType === "touch") return;
          hovered = { stage, index };
          wake();
        },
        quiet,
      );
      item.addEventListener("pointerleave", () => (hovered = null), quiet);
    });
  }

  function burst(x: number, y: number) {
    const wx = (x - size.width / 2) * (2 / size.height);
    const wy = (size.height / 2 - y) * (2 / size.height);
    pieces.forEach((p, i) => {
      const off = loose[i]!;
      const dx = p.x - wx;
      const dy = p.y - wy;
      const far = Math.hypot(dx, dy) + 0.12;
      const force = 1.5 / (0.35 + far);
      off.vx += (dx / far) * force * 1.6;
      off.vy += (dy / far) * force * 1.6;
      off.vz += (0.6 + ((i * 7) % 5) * 0.2) * force;
      off.paint = 1;
    });
    wake();
  }

  canvas.addEventListener(
    "webglcontextlost",
    () => {
      stop();
      onLost();
    },
    { signal: abort.signal },
  );
  const observer = new ResizeObserver(() => wake());
  observer.observe(document.body);

  function stop() {
    abort.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
    frame = 1;
    canvas.remove();
  }

  resize();
  // O primeiro quadro sai antes de a imagem parada sumir: a troca não pisca.
  cancelAnimationFrame(frame);
  tick(performance.now());
  return stop;
}
