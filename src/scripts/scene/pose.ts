import {
  chance,
  clamp01,
  mix,
  multiply,
  rotate,
  smooth,
  turn,
  type Kit,
  type Piece,
  type Quat,
} from "./kit";
import type { Floor } from "./gl";
import type { Moment, Sculpture } from "./sculptures";

// Do objeto para a tela: encaixa a escultura no lugar que a página reservou e mistura duas
// esculturas durante a passagem de uma seção para outra. Só contas.

export interface Spot {
  // Centro e tamanho do lugar, em unidades da cena (altura da janela = 2).
  x: number;
  y: number;
  width: number;
  height: number;
  // Giro que a pessoa deu arrastando, em radianos.
  dragX: number;
  dragY: number;
}

// Lugar em px da janela para unidades da cena.
export function spotOf(
  rect: { left: number; top: number; width: number; height: number },
  viewport: { width: number; height: number },
): Omit<Spot, "dragX" | "dragY"> {
  const unit = 2 / viewport.height;
  return {
    x: (rect.left + rect.width / 2 - viewport.width / 2) * unit,
    y: (viewport.height / 2 - rect.top - rect.height / 2) * unit,
    width: rect.width * unit,
    height: rect.height * unit,
  };
}

interface Placement {
  q: Quat;
  scale: number;
  spot: Spot;
}

export function placementOf(
  sculpture: Sculpture,
  spot: Spot,
  moment: Moment,
): Placement {
  const [width, height] = sculpture.size(moment);
  return {
    q: multiply(
      turn(sculpture.pitch + spot.dragX),
      turn(
        0,
        sculpture.yaw + (moment.scroll - 0.5) * sculpture.swing + spot.dragY,
      ),
    ),
    scale: Math.min(spot.width / width, spot.height / height),
    spot,
  };
}

function toWorld(from: Piece, { q, scale, spot }: Placement, out: Piece) {
  const at = rotate(q, from.x * scale, from.y * scale, from.z * scale);
  const face = multiply(q, [from.qx, from.qy, from.qz, from.qw]);
  out.x = spot.x + at[0];
  out.y = spot.y + at[1];
  out.z = at[2];
  [out.qx, out.qy, out.qz, out.qw] = face;
  out.hx = from.hx * scale;
  out.hy = from.hy * scale;
  out.hz = from.hz * scale;
  out.corner = from.corner * scale;
  out.edge = from.edge * scale;
  out.bend = from.bend / scale;
  out.lean = from.lean;
  out.red = from.red;
  out.green = from.green;
  out.blue = from.blue;
}

export interface Act {
  sculpture: Sculpture;
  spot: Spot;
  moment: Moment;
  kit: Kit;
}

function stage(act: Act): Placement {
  act.kit.reset();
  act.sculpture.build(act.kit, act.moment);
  return placementOf(act.sculpture, act.spot, act.moment);
}

// Uma escultura parada no lugar dela. Devolve quantas peças usou.
export function poseOne(act: Act, out: readonly Piece[]): number {
  const placement = stage(act);
  for (let i = 0; i < act.kit.count; i += 1) {
    toWorld(act.kit.pieces[i]!, placement, out[i]!);
  }
  return act.kit.count;
}

// A escultura se montando sem sair do próprio lugar: as peças nascem espalhadas em volta e
// se encaixam. Para quando há texto entre uma escultura e a outra. Grava em `out` a partir
// de `at` e devolve quantas peças usou.
export function poseArrive(
  act: Act,
  t: number,
  out: readonly Piece[],
  at: number,
): number {
  const placement = stage(act);
  const { width, height } = act.spot;
  for (let i = 0; i < act.kit.count; i += 1) {
    const p = out[at + i]!;
    toWorld(act.kit.pieces[i]!, placement, p);
    const k = pieceProgress(t, i);
    if (k === 1) continue;
    const off = 1 - k;
    p.x += off * (chance(i, 1) - 0.5) * width * 0.8;
    p.y += off * (chance(i, 2) - 0.4) * height * 0.5;
    p.z += off * chance(i, 3) * 0.6;
    [p.qx, p.qy, p.qz, p.qw] = multiply(
      turn(off * (chance(i, 6) - 0.5) * 5, off * (chance(i, 7) - 0.5) * 5),
      [p.qx, p.qy, p.qz, p.qw],
    );
    const grown = Math.min(1, k * 1.6);
    p.hx *= grown;
    p.hy *= grown;
    p.hz *= grown;
    p.corner *= grown;
    p.edge *= grown;
    p.bend /= Math.max(grown, 0.001);
  }
  return act.kit.count;
}

// Quanto cada peça já andou quando a passagem está em `t`: umas saem antes das outras.
const LAG = 0.42;
export function pieceProgress(t: number, index: number): number {
  return smooth(clamp01((t - chance(index, 5) * LAG) / (1 - LAG)));
}

// A passagem: cada peça de `from` voa até a peça de mesmo número em `to`. Quem sobra de um
// lado nasce ou some dentro de uma vizinha.
export function poseBetween(
  from: Act,
  to: Act,
  t: number,
  out: readonly Piece[],
  a: Piece,
  b: Piece,
): number {
  const placeA = stage(from);
  const placeB = stage(to);
  const countA = from.kit.count;
  const countB = to.kit.count;
  const count = Math.max(countA, countB);
  for (let i = 0; i < count; i += 1) {
    toWorld(from.kit.pieces[i % countA]!, placeA, a);
    toWorld(to.kit.pieces[i % countB]!, placeB, b);
    if (i >= countA) a.hx = a.hy = a.hz = a.corner = a.edge = 0;
    if (i >= countB) b.hx = b.hy = b.hz = b.corner = b.edge = 0;
    const k = pieceProgress(t, i);
    const air = Math.sin(Math.PI * k);
    const p = out[i]!;
    p.x = mix(a.x, b.x, k) + air * (chance(i, 1) - 0.5) * 0.9;
    p.y = mix(a.y, b.y, k) + air * (chance(i, 2) - 0.5) * 0.7;
    p.z = mix(a.z, b.z, k) + air * (chance(i, 3) - 0.35) * 1.1;
    // Giro pelo caminho mais curto, com uma volta a mais no ar.
    const flip =
      a.qx * b.qx + a.qy * b.qy + a.qz * b.qz + a.qw * b.qw < 0 ? -1 : 1;
    const q: [number, number, number, number] = [
      mix(a.qx, b.qx * flip, k),
      mix(a.qy, b.qy * flip, k),
      mix(a.qz, b.qz * flip, k),
      mix(a.qw, b.qw * flip, k),
    ];
    const size = Math.hypot(...q) || 1;
    const spun = multiply(
      turn(air * (chance(i, 6) - 0.5) * 3, air * (chance(i, 7) - 0.5) * 3),
      [q[0] / size, q[1] / size, q[2] / size, q[3] / size],
    );
    [p.qx, p.qy, p.qz, p.qw] = spun;
    p.hx = mix(a.hx, b.hx, k);
    p.hy = mix(a.hy, b.hy, k);
    p.hz = mix(a.hz, b.hz, k);
    p.corner = mix(a.corner, b.corner, k);
    p.edge = mix(a.edge, b.edge, k);
    p.bend = mix(a.bend, b.bend, k);
    p.lean = mix(a.lean, b.lean, k);
    p.red = mix(a.red, b.red, k);
    p.green = mix(a.green, b.green, k);
    p.blue = mix(a.blue, b.blue, k);
  }
  return count;
}

// O chão gira junto com o objeto; `dark` some no meio da passagem.
export function floorOf(act: Act, dark: number): Floor | null {
  const { floor: level } = act.sculpture;
  if (level === null) return null;
  const floor = typeof level === "function" ? level(act.moment) : level;
  const { q, scale, spot } = placementOf(act.sculpture, act.spot, act.moment);
  const reach = Math.max(...act.sculpture.size(act.moment)) * scale * 1.15;
  const at = rotate(q, 0, floor * scale, 0);
  const side = rotate(q, reach, 0, 0);
  const deep = rotate(q, 0, 0, reach);
  return { center: [spot.x + at[0], spot.y + at[1], at[2]], side, deep, dark };
}
