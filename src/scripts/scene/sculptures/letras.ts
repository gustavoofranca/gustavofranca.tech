import type { Kit, Tone } from "../kit";
import type { Moment, Sculpture } from ".";

// Letras de blocos: barras, arcos e pernas inclinadas, com a emenda à vista, para dar para
// ver que a palavra foi montada (e o que se solta quando ela desmonta).

const H = 7;
const T = 1.85;
const DEPTH = 2;
const SEAM = 0.05;
const LOOK = { corner: 0.24, edge: 0.22 };
const RIGHT = Math.PI / 2;

interface Pen {
  bar(x0: number, y0: number, x1: number, y1: number): void;
  // Arco do traço, do ângulo `from` ao `to`, em quartos de volta.
  arc(x: number, y: number, radius: number, from: number, to: number): void;
  leg(x0: number, y0: number, x1: number, y1: number, z: number): void;
}

const WIDE = 5.7;
const BOWL = WIDE / 2;
const MID = BOWL - T / 2;
// O S são duas curvas menores que se encontram no meio.
const TURN = (H + T) / 4;
const S_WIDE = TURN * 2;
const SLANT = 6.7;

const oval = (pen: Pen) => {
  pen.arc(BOWL, H - BOWL, MID, 0, 1);
  pen.arc(BOWL, H - BOWL, MID, 1, 2);
  pen.bar(0, BOWL, T, H - BOWL);
  pen.bar(WIDE - T, BOWL, WIDE, H - BOWL);
  pen.arc(BOWL, BOWL, MID, 2, 3);
  pen.arc(BOWL, BOWL, MID, 3, 4);
};

const GLYPHS: Record<string, { width: number; draw(pen: Pen): void }> = {
  G: {
    width: WIDE,
    draw(pen) {
      pen.arc(BOWL, H - BOWL, MID, 0.22, 1);
      pen.arc(BOWL, H - BOWL, MID, 1, 2);
      pen.bar(0, BOWL, T, H - BOWL);
      pen.arc(BOWL, BOWL, MID, 2, 3);
      pen.arc(BOWL, BOWL, MID, 3, 4);
      pen.bar(BOWL + 0.1, BOWL, WIDE, BOWL + 1.35);
    },
  },
  U: {
    width: WIDE,
    draw(pen) {
      pen.bar(0, BOWL, T, H);
      pen.bar(WIDE - T, BOWL, WIDE, H);
      pen.arc(BOWL, BOWL, MID, 2, 3);
      pen.arc(BOWL, BOWL, MID, 3, 4);
    },
  },
  S: {
    width: S_WIDE,
    draw(pen) {
      const radius = TURN - T / 2;
      pen.bar(TURN, H - T, S_WIDE + 0.15, H);
      pen.arc(TURN, H - TURN, radius, 1, 2);
      pen.arc(TURN, H - TURN, radius, 2, 3);
      pen.arc(TURN, TURN, radius, 0, 1);
      pen.arc(TURN, TURN, radius, 3, 4);
      pen.bar(-0.15, 0, TURN, T);
    },
  },
  T: {
    width: 5.5,
    draw(pen) {
      pen.bar(0, H - T, 5.5, H);
      pen.bar(2.75 - T / 2, 0, 2.75 + T / 2, H - T);
    },
  },
  A: {
    width: SLANT,
    draw(pen) {
      pen.leg(T / 2, 0, SLANT / 2 - 0.12, H, 0);
      pen.leg(SLANT - T / 2, 0, SLANT / 2 + 0.12, H, 0.1);
      pen.bar(SLANT / 2 - 1.05, 1.35, SLANT / 2 + 1.05, 2.65);
    },
  },
  V: {
    width: SLANT,
    draw(pen) {
      pen.leg(T / 2, H, SLANT / 2 - 0.12, 0, 0.1);
      pen.leg(SLANT - T / 2, H, SLANT / 2 + 0.12, 0, 0);
    },
  },
  O: { width: WIDE, draw: oval },
  "0": { width: WIDE, draw: oval },
  H: {
    width: WIDE,
    draw(pen) {
      pen.bar(0, 0, T, H);
      pen.bar(WIDE - T, 0, WIDE, H);
      pen.bar(T, (H - T) / 2, WIDE - T, (H + T) / 2);
    },
  },
  I: { width: T, draw: (pen) => pen.bar(0, 0, T, H) },
  "!": {
    width: T,
    draw(pen) {
      pen.bar(0, T + 0.5, T, H);
      pen.bar(0, 0, T, T);
    },
  },
  "4": {
    width: WIDE,
    draw(pen) {
      pen.bar(0, 1.5 + T, T, H);
      pen.bar(0, 1.5, WIDE - T, 1.5 + T);
      pen.bar(WIDE - T, 0, WIDE, H);
    },
  },
};

const LINE = 1.15;
// O V encaixa no A e o T avança sobre o A: sem isto sobraria um buraco entre eles.
const KERN: Record<string, number> = { TA: 0.1, AV: -0.95, VO: 0.25 };
const spaceAfter = (row: string, index: number) =>
  KERN[row.slice(index, index + 2)] ?? 0.72;

function rowsOf({ word, tall }: Moment): string[] {
  if (!tall || word.length < 5) return [word];
  const half = Math.floor(word.length / 2);
  return [word.slice(0, half), word.slice(half)];
}

const widthOf = (row: string) =>
  [...row].reduce(
    (sum, letter, index) =>
      sum +
      (GLYPHS[letter]?.width ?? 0) +
      (index < row.length - 1 ? spaceAfter(row, index) : 0),
    0,
  );

function penFor(kit: Kit, left: number, base: number, tone: Tone): Pen {
  return {
    bar(x0, y0, x1, y1) {
      kit.box(
        left + (x0 + x1) / 2,
        base + (y0 + y1) / 2,
        0,
        x1 - x0 - SEAM,
        y1 - y0 - SEAM,
        DEPTH,
        tone,
        LOOK,
      );
    },
    arc(x, y, radius, from, to) {
      kit.arc(
        left + x,
        base + y,
        0,
        radius,
        T - SEAM,
        DEPTH,
        from * RIGHT,
        to * RIGHT,
        SEAM,
        tone,
        LOOK,
      );
    },
    // Perna inclinada, cortada na altura da letra (o cisalhamento deixa topo e pé retos).
    leg(x0, y0, x1, y1, z) {
      const lean = (x1 - x0) / (y1 - y0);
      kit.box(
        left + (x0 + x1) / 2,
        base + (y0 + y1) / 2,
        z,
        T * Math.hypot(1, lean) - SEAM,
        Math.abs(y1 - y0) - SEAM,
        DEPTH,
        tone,
        { ...LOOK, lean },
      );
    },
  };
}

export const letters: Sculpture = {
  size(moment) {
    const rows = rowsOf(moment);
    return [
      Math.max(...rows.map(widthOf)) + 1,
      rows.length * H + (rows.length - 1) * LINE + 1.6,
    ];
  },
  pitch: 0.2,
  yaw: -0.1,
  swing: 0.3,
  floor: (moment) => {
    const lines = rowsOf(moment).length;
    return -(lines * H + (lines - 1) * LINE) / 2 - 0.25;
  },
  build(kit, moment) {
    const rows = rowsOf(moment);
    const high = rows.length * H + (rows.length - 1) * LINE;
    rows.forEach((row, line) => {
      let left = -widthOf(row) / 2;
      const base = high / 2 - H - line * (H + LINE);
      [...row].forEach((letter, index) => {
        // Uma onda curta percorre a palavra enquanto a cena está acordada.
        const wave = Math.sin(moment.time * 1.6 - (index + line * 3) * 0.55);
        kit.group({ y: wave * 0.14, z: wave * 0.24 }, () =>
          GLYPHS[letter]?.draw(penFor(kit, left, base, moment.tone)),
        );
        left += (GLYPHS[letter]?.width ?? 0) + spaceAfter(row, index);
      });
    });
  },
};
