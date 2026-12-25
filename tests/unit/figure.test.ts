import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { CUES, STORY_LENGTH } from "@/lib/storyline";
import {
  Actor,
  HITS,
  WAVE,
  chipped,
  strikesAt,
  track,
  waveAt,
  type Scene,
} from "@/scripts/gem/figure/actor";
import { unpack } from "@/scripts/gem/figure/load";
import { BOX, PARTS, STAND, type Part } from "@/scripts/gem/figure/props";
import { buildProps } from "@/scripts/gem/figure/props";
import {
  around,
  between,
  facing,
  newPose,
  sample,
  solve,
  turn,
  type Vec3,
} from "@/scripts/gem/figure/rig";

const data = unpack(
  new Uint8Array(gunzipSync(readFileSync("src/assets/figure/figure.bin"))),
);
const WIDTH = 2;
const far = (a: Vec3, b: Vec3) =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// Encena um instante e devolve a cena e o lugar de uma peça.
function at(time: number) {
  const actor = new Actor(data);
  const scene = actor.play({ time, clock: 0, width: WIDTH, look: null }, 1);
  const spot = (part: Part): Vec3 | null => {
    const slot = (data.bones.length + PARTS.indexOf(part)) * 12;
    const rows = actor.bones.subarray(slot, slot + 12);
    if (rows.every((n) => n === 0)) return null;
    return [rows[3]!, rows[7]!, rows[11]!];
  };
  return { scene, spot };
}

describe("arquivo do boneco", () => {
  it("traz a malha inteira, com índices e pesos que fecham", () => {
    expect(data.position).toHaveLength(data.count * 3);
    expect(data.index.length % 3).toBe(0);
    expect(data.index.reduce((a, b) => Math.max(a, b), 0)).toBe(data.count - 1);
    for (let i = 0; i < data.count; i += 97) {
      const four = data.weights.subarray(i * 4, i * 4 + 4);
      expect(four.reduce((a, b) => a + b, 0)).toBe(255);
      four.forEach((weight, k) => {
        if (weight) expect(data.joints[i * 4 + k]).toBeLessThan(78);
      });
    }
  });

  it("tem os sete movimentos e o pai de cada osso antes dele", () => {
    expect(Object.keys(data.clips).sort()).toEqual([
      "cheer",
      "chop",
      "football_catch",
      "idle",
      "place_box",
      "walk",
      "walk_box",
    ]);
    data.bones.forEach((bone, i) => expect(bone.parent).toBeLessThan(i));
  });
});

describe("esqueleto", () => {
  it("parado, ele tem os pés no chão e a cabeça no alto", () => {
    const pose = sample(
      data.bones,
      data.clips["idle"]!,
      0,
      newPose(data.bones),
    );
    const id = (name: string) => data.bones.findIndex((b) => b.name === name);
    const world = solve(
      data.bones,
      pose,
      id("Hip"),
      { turn: [0, 0, 0, 1], at: [0, 0, 0] },
      new Map(),
      new Float32Array(data.bones.length * 12),
    );
    expect(world[id("L_Foot")]!.at[1]).toBeCloseTo(0.05, 1);
    expect(world[id("Head")]!.at[1]).toBeCloseTo(0.75, 1);
    // Esquerda dele é a direita de quem olha.
    expect(world[id("L_Hand")]!.at[0]).toBeGreaterThan(0);
    expect(world[id("R_Hand")]!.at[0]).toBeLessThan(0);
  });

  it("gira para onde se pede", () => {
    const q = facing([0, 0, 1], [1, 0, 0]);
    const up = turn(q, [0, 1, 0]);
    const front = turn(q, [0, 0, 1]);
    [0, 0, 1].forEach((n, i) => expect(up[i]).toBeCloseTo(n));
    [1, 0, 0].forEach((n, i) => expect(front[i]).toBeCloseTo(n));
    const half = between(
      around([0, 1, 0], 0),
      around([0, 1, 0], Math.PI / 2),
      0.5,
    );
    const [x, , z] = turn(half, [0, 0, 1]);
    expect(x).toBeCloseTo(Math.SQRT1_2);
    expect(z).toBeCloseTo(Math.SQRT1_2);
  });
});

describe("objetos", () => {
  it("cada peça é presa ao osso dela, com normais para fora", () => {
    const white = [255, 255, 255] as const;
    const mesh = buildProps(78, {
      box: white,
      lining: white,
      stand: white,
      handle: white,
      metal: white,
    });
    expect(mesh.count % 3).toBe(0);
    const used = new Set<number>();
    for (let i = 0; i < mesh.count; i += 1) used.add(mesh.joints[i * 4]!);
    expect([...used].sort((a, b) => a - b)).toEqual(
      PARTS.map((_, i) => 78 + i),
    );
    // No suporte, que é convexo na altura do tampo, a normal aponta para longe do eixo.
    const slot = 78 + PARTS.indexOf("standA");
    for (let i = 0; i < mesh.count; i += 3) {
      if (mesh.joints[i * 4] !== slot) continue;
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = mesh.position.subarray(
        i * 3,
        i * 3 + 9,
      ) as unknown as number[];
      const n = [
        (by! - ay!) * (cz! - az!) - (bz! - az!) * (cy! - ay!),
        (bx! - ax!) * (cy! - ay!) - (by! - ay!) * (cx! - ax!),
      ];
      const side = n[0]! * (ax! + bx! + cx!) + n[1]! * (az! + bz! + cz!);
      expect(side).toBeGreaterThan(-1e-9);
    }
  });
});

describe("marcas", () => {
  it("anda em linha reta de uma à outra e para nas pontas", () => {
    const marks = [
      [1, 0],
      [2, 10],
      [4, 0],
    ] as const;
    expect(track(0, marks)).toBe(0);
    expect(track(1.5, marks)).toBe(5);
    expect(track(3, marks)).toBe(5);
    expect(track(9, marks)).toBe(0);
  });

  it("a pedra só é cortada quando o martelo bate", () => {
    expect(chipped(HITS[0]! - 0.1)).toBe(0);
    expect(chipped(HITS[0]! + 0.2)).toBeCloseTo(1 / 6);
    expect(chipped(HITS[1]! - 0.1)).toBeCloseTo(1 / 6);
    expect(chipped(9)).toBe(1);
    expect(strikesAt(0)).toBeLessThan(0);
    expect(strikesAt(HITS[2]!)).toBe(2);
  });
});

describe("o boneco na história", () => {
  const [walkA, walkB, walkC] = CUES.walks;

  it("recebe a caixa nas mãos e a deixa no suporte", () => {
    expect(at(-1).spot("box")).toBeNull();
    const falling = at(-0.4).spot("box")!;
    const caught = at(0).spot("box")!;
    expect(falling[1]).toBeGreaterThan(caught[1]);
    const box = at(CUES.lid[0]).spot("box")!;
    const stand = at(CUES.lid[0]).spot("standA")!;
    expect(far(box, [stand[0], STAND.height, stand[2]])).toBeLessThan(0.001);
    expect(at(walkB[1]).spot("box")).toBeNull();
  });

  it("tira a pedra de dentro da caixa e a põe no outro suporte", () => {
    const inside = at(CUES.rise[0]);
    const box = inside.spot("box")!;
    const { at: gem, tall } = inside.scene.gem;
    expect(gem[1] + tall / 2).toBeLessThan(box[1] + BOX.height);
    expect(gem[1] - tall / 2).toBeGreaterThan(box[1]);
    const work = at(CUES.cut[0] + 0.5);
    const stand = work.spot("standB")!;
    expect(work.scene.gem.at[1] - work.scene.gem.tall / 2).toBeCloseTo(
      STAND.height,
    );
    expect(work.scene.gem.at[0]).toBeCloseTo(stand[0]);
    expect(work.scene.gem.cut).toBeGreaterThan(0);
  });

  it("termina com a pedra pronta acima da cabeça", () => {
    const { gem } = at(STORY_LENGTH).scene;
    expect(gem.cut).toBe(1);
    expect(gem.at[1] - gem.tall / 2).toBeGreaterThan(1);
    expect(at(99).scene.gem).toEqual(gem);
  });

  it("nada salta enquanto se rola", () => {
    const actor = new Actor(data);
    let last: Scene["gem"] | null = null;
    let from: Float32Array | null = null;
    const hand = data.bones.findIndex((bone) => bone.name === "R_Hand") * 12;
    for (let time = -1; time <= STORY_LENGTH; time += 0.0025) {
      const { gem } = actor.play(
        { time, clock: 0, width: WIDTH, look: null },
        0.016,
      );
      if (last && gem.show) expect(far(gem.at, last.at)).toBeLessThan(0.02);
      const now = actor.bones.slice(hand, hand + 12);
      // Passo fino: golpe rápido se divide nele, salto de verdade não.
      const striking = time > CUES.cut[0] - 0.2 && time < CUES.cut[1] + 0.2;
      if (from) {
        const jump = far(
          [now[3]!, now[7]!, now[11]!],
          [from[3]!, from[7]!, from[11]!],
        );
        expect(jump).toBeLessThan(striking ? 0.1 : 0.04);
      }
      last = gem;
      from = now;
    }
  });

  it("anda sem sair do lugar, com os quadros passando", () => {
    for (const walk of [walkA, walkB, walkC]) {
      const middle = (walk[0] + walk[1]) / 2;
      const { feet } = at(middle).scene;
      expect(Math.abs((feet[0]! + feet[4]!) / 2)).toBeLessThan(0.25);
    }
    const before = at(walkA[0] + 0.5).spot("standA")!;
    const after = at(walkA[1]).spot("standA")!;
    expect(before[0]).toBeGreaterThan(after[0]);
  });
});

describe("aceno no fim da página", () => {
  const id = (name: string) => data.bones.findIndex((b) => b.name === name);
  // A altura de um ponto do corpo: a matriz do osso aplicada ao lugar dele parado.
  const height = (actor: Actor, name: string) => {
    const { inverse } = data.bones[id(name)]!;
    // Onde o osso está na malha: a volta de `inverse`, que é rotação e lugar.
    const at = [0, 1, 2].map(
      (c) =>
        -(
          inverse[c]! * inverse[3]! +
          inverse[4 + c]! * inverse[7]! +
          inverse[8 + c]! * inverse[11]!
        ),
    );
    const row = actor.bones.subarray(id(name) * 12 + 4, id(name) * 12 + 8);
    return row[0]! * at[0]! + row[1]! * at[1]! + row[2]! * at[2]! + row[3]!;
  };
  const greet = (wave: number, fresh = true) => {
    const actor = new Actor(data);
    actor.greet({ clock: 0, look: null, wave, fresh }, 1);
    return actor;
  };

  it("chega com a mão no alto, balança e a abaixa antes de 5 s", () => {
    expect(waveAt(0, true)).toEqual({ lift: 1, swing: 0 });
    expect(waveAt(0, false).lift).toBe(0);
    const swings = Array.from(
      { length: 60 },
      (_, i) => waveAt((i / 60) * WAVE, true).swing,
    );
    expect(Math.max(...swings)).toBeGreaterThan(0.9);
    expect(Math.min(...swings)).toBeLessThan(-0.9);
    expect(waveAt(WAVE, true)).toEqual({ lift: 0, swing: 0 });
    // WCAG 2.2.2: nada se mexe sozinho por mais de 5 s.
    expect(WAVE).toBeLessThan(5);
  });

  it("ergue só a mão esquerda, acima do queixo, e depois descansa", () => {
    const up = greet(0);
    expect(height(up, "L_Hand")).toBeGreaterThan(0.75);
    expect(height(up, "R_Hand")).toBeLessThan(0.55);
    expect(height(greet(WAVE), "L_Hand")).toBeLessThan(0.55);
  });

  it("não traz nada da história junto", () => {
    const { bones } = greet(0);
    expect(bones.subarray(data.bones.length * 12).every((n) => n === 0)).toBe(
      true,
    );
  });
});
