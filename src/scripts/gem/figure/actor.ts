import { CUES, STORY_LENGTH, eased, part, storyAt } from "@/lib/storyline";
import type { Span } from "@/lib/storyline";
import { clamp, mix } from "../math";
import type { FigureData } from "./load";
import { BOX, PARTS, STAND, type Part } from "./props";
import {
  add,
  around,
  between,
  blend,
  facing,
  newPose,
  rows,
  sample,
  solve,
  times,
  turn,
  type Joint,
  type Quat,
  type Vec3,
} from "./rig";

// O boneco na história do rubi: pega a caixa que cai, anda com ela enquanto os quadros
// passam, põe no suporte, tira a pedra, lapida a marteladas e a ergue. A rolagem é o tempo
// de tudo; o relógio só respira, e a cabeça segue o ponteiro.

// Batidas do movimento "chop", em segundos dele.
export const HITS = [1.17, 1.88, 2.58, 3.29, 4, 4.71];
const CHOP: Span = [0.4, 4.95];
// "place_box": as mãos fecham na caixa até aqui, abertas daqui em diante, e o fim.
const GRIP = 1.45;
const LOOSE = 2.05;
const REST = 3.04;
// Quanto o andar avança numa volta de dois passos.
const STRIDE = 1.13;
// Distância do corpo ao meio do suporte, e do punho ao que ele segura.
const REACH = 0.2;
const PALM = 0.045;
// Altura da pedra: na caixa, nas mãos e no fim.
const SMALL = 0.085;
const HELD = 0.165;
const GREAT = 0.44;
// Os braços e a pedra sobem juntos.
const RAISE: Span = [CUES.finale[0], CUES.finale[0] + 0.7];
// Para onde o corpo vira em cada quadro (0 = de frente, positivo = para a direita).
const TALK = -0.16;
const PLACE = -0.12;
const WORK = 0.5;
const SHOW = -0.1;
const AWAY = 1.25;
const HELLO = -0.22;

const UP: Vec3 = [0, 1, 0];
const yaw = (angle: number) => around(UP, angle);

// Vai de marca em marca: [tempo, valor].
export function track(
  time: number,
  marks: readonly (readonly [time: number, value: number])[],
): number {
  let value = marks[0]![1];
  marks.forEach(([to, next], i) => {
    const before = marks[i - 1];
    if (!before || time <= before[0]) return;
    value =
      time >= to ? next : mix(before[1], next, part(time, [before[0], to]));
  });
  return value;
}

// O corte avança a cada batida, não entre uma e outra.
export function chipped(seconds: number): number {
  return (
    HITS.reduce(
      (sum, hit) => sum + eased(seconds, [hit - 0.02, hit + 0.16]),
      0,
    ) / HITS.length
  );
}

// Batidas dadas, com a fração da próxima; negativo antes da primeira.
export function strikesAt(seconds: number): number {
  const done = HITS.filter((hit) => seconds >= hit).length;
  if (done === 0) return -1;
  return done - 1 + (seconds - HITS[done - 1]!) / 0.71;
}

// O aceno do fim da página, em segundos: a mão já chega no alto, vai e volta, e desce.
export const WAVE = 3.2;
const LOWER: Span = [2.4, WAVE];
const RAISED: Span = [0, 0.45];
const SWINGS = 3;
// Instante de "cheer" com o cotovelo na altura do ombro e a palma aberta.
const PALM_UP = 3.2;

// Quanto a mão está erguida e para que lado balança, a tantos segundos do começo do aceno.
// `fresh` é o da chegada: a mão já está no alto, como na imagem parada.
export function waveAt(
  seconds: number,
  fresh: boolean,
): { lift: number; swing: number } {
  if (seconds >= WAVE) return { lift: 0, swing: 0 };
  const lift =
    (fresh ? 1 : eased(seconds, RAISED)) * (1 - eased(seconds, LOWER));
  const beat = part(seconds, [RAISED[1] * 0.6, LOWER[0]]);
  return { lift, swing: Math.sin(beat * SWINGS * Math.PI * 2) * lift };
}

export interface Greeting {
  clock: number;
  look: Play["look"];
  // Segundos desde o começo do aceno.
  wave: number;
  fresh: boolean;
}

export interface Play {
  time: number;
  // Relógio do respirar, em segundos, que para quando ninguém mexe.
  clock: number;
  // Largura do palco em alturas do boneco: é o quanto os quadros andam.
  width: number;
  // Para onde olhar: lados e altura, de -1 a 1; nulo sem ponteiro.
  look: readonly [number, number] | null;
}

export interface Scene {
  // O quanto a câmera chega perto e o que fica no alto do quadro, em alturas do boneco.
  zoom: number;
  top: number;
  // A pedra: meio dela, altura, giro e quanto já foi lapidada.
  gem: {
    at: Vec3;
    tall: number;
    turn: Vec3;
    cut: number;
    show: number;
    // O quanto já está solta no ar: só aí a sombra dela é só dela.
    free: number;
  };
  strikes: number;
  feet: Float32Array;
}

export class Actor {
  readonly bones: Float32Array<ArrayBuffer>;
  private readonly ids: Record<string, number>;
  private readonly pose;
  private readonly spare;
  private head: [number, number] = [0, 0];
  private world: readonly Joint[] = [];
  // Da clavícula esquerda à ponta dos dedos.
  private readonly arm: ReadonlySet<number>;

  constructor(private readonly data: FigureData) {
    this.bones = new Float32Array((data.bones.length + PARTS.length) * 12);
    this.ids = Object.fromEntries(data.bones.map((bone, i) => [bone.name, i]));
    this.pose = newPose(data.bones);
    this.spare = newPose(data.bones);
    const arm = new Set([this.ids["L_Clavicle"]!]);
    // O pai vem sempre antes do filho.
    data.bones.forEach(({ parent }, i) => arm.has(parent) && arm.add(i));
    this.arm = arm;
  }

  // A cabeça e os olhos seguem o ponteiro, e o peito respira. `free` é o quanto ele pode
  // olhar para fora do trabalho; `raise`, o quanto olha para cima.
  private gaze(
    look: Play["look"],
    free: number,
    raise: number,
    side: Vec3,
    clock: number,
    dt: number,
  ): Map<number, Quat> {
    const { ids } = this;
    const goal: [number, number] = look
      ? [
          clamp(look[0], -1, 1) * 0.55 * free,
          clamp(look[1], -1, 1) * 0.3 * free,
        ]
      : [0, 0];
    const chase = 1 - Math.exp(-dt * 6);
    this.head = [
      mix(this.head[0], goal[0], chase),
      mix(this.head[1], goal[1], chase),
    ];
    const breath = Math.sin(clock * 1.7) * 0.008;
    const nod = (angle: number) => around(side, angle);
    const eyes = times(yaw(this.head[0] * 0.35), nod(-this.head[1] * 0.3));
    return new Map<number, Quat>([
      [ids["Spine01"]!, nod(breath)],
      [
        ids["NeckTwist01"]!,
        times(yaw(this.head[0] * 0.35), nod(-this.head[1] * 0.35)),
      ],
      [
        ids["Head"]!,
        times(yaw(this.head[0] * 0.65), nod(-this.head[1] * 0.65 - raise)),
      ],
      [ids["L_Eye"]!, eyes],
      [ids["R_Eye"]!, eyes],
    ]);
  }

  // No fim da página: de frente para quem chegou, acenando com a mão de fora.
  greet({ clock, look, wave, fresh }: Greeting, dt: number) {
    const { data, ids, pose } = this;
    PARTS.forEach((name) => this.hide(name));
    // Só o começo de "idle", indo e voltando: depois dele o corpo dá um passo para o lado.
    const rest = 3 - Math.cos(clock * 0.5) * 3;
    sample(data.bones, data.clips["idle"]!, rest, pose);
    const { lift, swing } = waveAt(wave, fresh);
    if (lift > 0) {
      sample(data.bones, data.clips["cheer"]!, PALM_UP, this.spare);
      blend(pose, this.spare, lift, this.arm);
    }
    const root: Joint = { turn: yaw(HELLO), at: [0, 0, 0] };
    const side = turn(root.turn, [1, 0, 0]);
    const extra = this.gaze(look, 1, 0, side, clock, dt);
    const front = turn(root.turn, [0, 0, 1]);
    extra.set(ids["L_Forearm"]!, around(front, lift * 0.2 + swing * 0.3));
    extra.set(ids["L_Hand"]!, around(front, swing * 0.16));
    this.world = solve(data.bones, pose, ids["Hip"]!, root, extra, this.bones);
  }

  // Onde os pés tocam o chão, na última pose; sobra lugar para dois suportes.
  feet(): Float32Array {
    const marks = new Float32Array(16);
    ["L_Foot", "R_Foot"].forEach((name, i) => {
      const [x, y, z] = this.world[this.ids[name]!]!.at;
      const down = clamp(1 - (y - 0.05) * 12, 0.3, 1);
      marks.set([x, z, 0.05 * down, 0.075], i * 4);
    });
    return marks;
  }

  private put(name: Part, { turn: q, at }: Joint, size = 1) {
    const slot = this.data.bones.length + PARTS.indexOf(name);
    rows(q, at, this.bones, slot);
    if (size === 1) return;
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 3; c += 1) this.bones[slot * 12 + r * 4 + c]! *= size;
    }
  }

  // Fora de cena: a peça some num ponto só.
  private hide(name: Part) {
    const slot = this.data.bones.length + PARTS.indexOf(name);
    this.bones.fill(0, slot * 12, slot * 12 + 12);
  }

  private layer(clip: string, seconds: number, weight: number) {
    if (weight <= 0) return;
    const { bones, clips } = this.data;
    sample(bones, clips[clip]!, seconds, this.spare);
    blend(this.pose, this.spare, weight);
  }

  play({ time, clock, width, look }: Play, dt: number): Scene {
    const now = Math.min(time, STORY_LENGTH);
    const story = storyAt(now);
    const { data, ids, pose } = this;
    const [walkA, walkB, walkC] = CUES.walks;

    // Andando: qual travessia, quanto dela, e as voltas do passo que cabem no quadro.
    const walk = CUES.walks.find(([from, to]) => now > from && now < to);
    const gone = walk ? eased(now, walk) : 0;
    const laps = Math.max(1, Math.round(width / STRIDE));
    const phase = (gone * laps) % 1;
    const stepping = Math.min(1, gone / 0.07, (1 - gone) / 0.07);

    const chop = track(now, [
      [CUES.cut[0] - 0.15, CHOP[0]],
      [CUES.cut[1], CHOP[1]],
    ]);
    const working =
      eased(now, [walkB[1] + 0.3, CUES.cut[0]]) *
      (1 - eased(now, [CUES.cut[1] - 0.05, CUES.cut[1] + 0.12]));
    const lifting = eased(now, RAISE);

    sample(data.bones, data.clips["idle"]!, clock % 15.33, pose);
    this.layer(
      "football_catch",
      track(now, [
        [CUES.drop[0], 0.2],
        [CUES.drop[1], 1.25],
        [0.95, 3.45],
      ]),
      eased(now, [CUES.drop[0] - 0.4, CUES.drop[0]]),
    );
    this.layer(
      "place_box",
      track(now, [
        [walkA[1], 0],
        [walkA[1] + 0.4, GRIP],
        [CUES.lid[0] + 0.25, REST],
        [CUES.rise[0] - 0.1, REST],
        [CUES.rise[0] + 0.15, LOOSE],
        [CUES.rise[0] + 0.35, GRIP],
        [CUES.rise[1], 0],
        [walkB[1], 0],
        [walkB[1] + 0.4, GRIP],
        [CUES.cut[1], GRIP],
        [walkC[0], 0],
      ]),
      eased(now, [0.6, 1.1]),
    );
    this.layer("walk_box", phase * 2.3333, clamp(stepping));
    this.layer("chop", chop, working);
    // No fim ele comemora devagar, indo e voltando no mesmo trecho.
    this.layer("cheer", 3.4 + Math.sin(clock * 0.5) * 0.9, lifting);

    const turning = clamp(Math.min(gone / 0.2, (1 - gone) / 0.24));
    const calm = track(now, [
      [walkA[0], TALK],
      [walkA[1], PLACE],
      [walkB[0], PLACE],
      [walkB[1], WORK],
      [walkC[0], WORK],
      [walkC[1], SHOW],
    ]);
    const body = mix(calm, AWAY, turning * turning * (3 - 2 * turning));
    const root: Joint = {
      turn: yaw(body),
      // O passo anda no lugar: quem passa é o quadro.
      at: add(
        turn(yaw(body), [0, 0, -STRIDE * phase * clamp(stepping)]),
        // O pulo da caixa vai longe para o lado do texto: aqui ele volta um tanto.
        [0.13 * eased(now, [-0.35, 0]) * (1 - eased(now, [0.45, 1.05])), 0, 0],
      ),
    };

    // A cabeça segue o ponteiro, menos quando o trabalho pede os olhos dele.
    const free =
      (1 - working * 0.8) * (1 - turning * 0.8) * (1 - lifting * 0.6);
    const side = turn(root.turn, [1, 0, 0]);
    const extra = this.gaze(look, free, lifting * 0.22, side, clock, dt);
    this.world = solve(data.bones, pose, ids["Hip"]!, root, extra, this.bones);
    const { world } = this;
    const at = (name: string) => world[ids[name]!]!.at;

    // O que está nas mãos: no meio delas, um pouco à frente.
    const [left, right] = [at("L_Hand"), at("R_Hand")];
    const middle = add(add([0, 0, 0], left, 0.5), right, 0.5);
    const across: Vec3 = [left[0] - right[0], 0, left[2] - right[2]];
    const front = Math.atan2(-across[2], across[0]);
    const held = add(middle, turn(yaw(front), [0, 0, PALM]));

    // Os suportes andam com o quadro deles.
    const stand = (panel: number, angle: number): Joint => {
      const [x, y, z] = turn(yaw(angle), [0, 0, REACH]);
      return {
        turn: yaw(angle),
        at: [x + (panel - story.panel) * width, y, z],
      };
    };
    const standA = stand(1, PLACE);
    const standB = stand(2, WORK);
    const near = (panel: number) => Math.abs(panel - story.panel) < 1;
    if (near(1)) this.put("standA", standA);
    else this.hide("standA");
    if (near(2)) this.put("standB", standB);
    else this.hide("standB");

    const boxed = this.placeBox(now, held, front, standA, story.lid);
    const gem = this.placeGem(now, story, held, front, standB, boxed, clock);
    this.placeHammer(now, world, standB, near(2));

    const feet = this.feet();
    if (near(1)) feet.set([standA.at[0], standA.at[2], 0.12, 0.1], 8);
    if (near(2)) feet.set([standB.at[0], standB.at[2], 0.16, 0.1], 12);

    // De longe enquanto a caixa cai, para o pulo caber no quadro, com os pés no lugar.
    const far = mix(0.86, 1, eased(now, [0.15, 1.05]));
    const close = eased(now, [walkB[1] + 0.05, CUES.cut[0] + 0.1]);
    const leave = eased(now, [CUES.cut[1], walkC[0] + 0.4]);
    return {
      zoom: far * mix(1, 1.34, close * (1 - leave)) * mix(1, 0.94, lifting),
      top: mix(1, 1.46, eased(now, CUES.finale)) / far,
      gem,
      strikes: working > 0.5 ? strikesAt(chop) : -1,
      feet,
    };
  }

  private placeBox(
    now: number,
    held: Vec3,
    front: number,
    stand: Joint,
    lid: number,
  ): Joint | null {
    const [walkA, walkB] = CUES.walks;
    if (now <= CUES.drop[0] || now >= walkB[1]) {
      (
        ["box", "flapFront", "flapBack", "flapLeft", "flapRight"] as const
      ).forEach((name) => this.hide(name));
      return null;
    }
    const base = add(held, [0, -BOX.height / 2, 0]);
    let box: Joint = { turn: yaw(front), at: base };
    // Cai de fora da janela e chega às mãos na marca.
    const fall = 1 - part(now, CUES.drop);
    if (fall > 0) {
      const tumble = around([0.3, 0, 1], fall * 0.9);
      box = {
        turn: times(yaw(front + fall * 1.6), tumble),
        at: add(base, [0, fall * (0.5 + fall) * 1.5, 0]),
      };
    }
    const set = eased(now, [walkA[1] + 0.28, walkA[1] + 0.4]);
    const top: Joint = {
      turn: stand.turn,
      at: add(stand.at, [0, STAND.height, 0]),
    };
    box = {
      turn: between(box.turn, top.turn, set),
      at: add(box.at, add(top.at, box.at, -1), set),
    };
    this.put("box", box);

    // As abas: deitadas para dentro quando fechadas, passam da vertical e caem para fora.
    const flaps: [Part, number, number, number][] = [
      ["flapFront", 0, BOX.depth / 2, 0],
      ["flapRight", Math.PI / 2, BOX.width / 2, 0.25],
      ["flapBack", Math.PI, BOX.depth / 2, 0],
      ["flapLeft", -Math.PI / 2, BOX.width / 2, 0.25],
    ];
    for (const [name, angle, away, early] of flaps) {
      // Primeiro as de cima (frente e trás), depois as dos lados.
      const open = clamp((lid - early) / 0.75);
      const hinge: Quat = times(yaw(angle), around([1, 0, 0], open * 3.75));
      this.put(name, {
        turn: times(box.turn, hinge),
        at: add(
          box.at,
          turn(times(box.turn, yaw(angle)), [0, BOX.height, away]),
        ),
      });
    }
    return box;
  }

  private placeGem(
    now: number,
    story: ReturnType<typeof storyAt>,
    held: Vec3,
    front: number,
    stand: Joint,
    box: Joint | null,
    clock: number,
  ): Scene["gem"] {
    const [, walkB] = CUES.walks;
    const inBox = box ? add(box.at, [0, 0.055, 0]) : held;
    const out = eased(now, [CUES.rise[0], CUES.rise[0] + 0.45]);
    let tall = mix(SMALL, HELD, out);
    let at = add(inBox, add(held, inBox, -1), out);
    let facingTo = front * out;

    // No suporte ela fica de pé enquanto é lapidada, e volta para as mãos no fim.
    const down =
      eased(now, [walkB[1] + 0.28, walkB[1] + 0.4]) *
      (1 - eased(now, [CUES.cut[1] + 0.08, CUES.cut[1] + 0.2]));
    const seat = add(stand.at, [0, STAND.height + tall * 0.5, 0]);
    at = add(at, add(seat, at, -1), down);
    facingTo = mix(facingTo, WORK * 0.6, down);

    const up = story.finale;
    const free = eased(now, RAISE);
    at = add(
      at,
      add([0, 1.02 + GREAT / 2 + Math.sin(clock * 0.9) * 0.008, 0.02], at, -1),
      free,
    );
    // Sobe com a mão esquerda, ao lado do rosto, e não na frente dele.
    const swing = Math.sin(Math.PI * free);
    at = add(at, [swing * 0.24, 0, swing * 0.06]);
    tall = mix(tall, GREAT, up);
    const seconds = track(now, [
      [CUES.cut[0] - 0.15, CHOP[0]],
      [CUES.cut[1], CHOP[1]],
    ]);
    return {
      at,
      tall,
      turn: [
        mix(0, -0.16, up),
        facingTo * (1 - free) + up * (Math.PI * 2 + 0.3),
        mix(0, 0.2, up),
      ],
      cut: chipped(seconds),
      show: story.show,
      free,
    };
  }

  // Deitado no suporte até a mão chegar, e de volta a ele no fim.
  private placeHammer(
    now: number,
    world: readonly Joint[],
    stand: Joint,
    seen: boolean,
  ) {
    if (!seen) return this.hide("hammer");
    const at = (name: string) => world[this.ids[name]!]!.at;
    const [walk] = [CUES.walks[1]];
    // O vão do punho fechado: no meio das três juntas do dedo do meio.
    const fist = ["R_Mid1", "R_Mid2", "R_Mid3"].reduce<Vec3>(
      (sum, name) => add(sum, at(name), 1 / 3),
      [0, 0, 0],
    );
    // Embaixo a cabeça do martelo está em cima da pedra; no alto ele tomba para trás.
    const high = clamp((at("R_Hand")[1] - 0.53) / 0.12);
    const up = turn(stand.turn, [
      mix(0.42, -0.1, high),
      mix(0.86, 0.95, high),
      mix(0.22, -0.3, high),
    ]);
    const hit = turn(stand.turn, [mix(0.75, 0.55, high), -0.4, 0.6]);
    const hand: Joint = {
      turn: facing(up, hit),
      at: fist,
    };
    const flat: Joint = {
      turn: times(
        times(stand.turn, yaw(0.3)),
        times(around([1, 0, 0], -Math.PI / 2), yaw(Math.PI / 2)),
      ),
      at: add(stand.at, turn(stand.turn, [-0.1, STAND.height + 0.016, 0.02])),
    };
    const taken =
      eased(now, [walk[1] + 0.35, walk[1] + 0.5]) *
      (1 - eased(now, [CUES.cut[1] - 0.05, CUES.cut[1] + 0.08]));
    this.put("hammer", {
      turn: between(flat.turn, hand.turn, taken),
      at: add(flat.at, add(hand.at, flat.at, -1), taken),
    });
  }
}
