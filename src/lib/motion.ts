// Mola: chega ao destino passando um pouco dele, e não recomeça quando o destino muda.

export interface Moving {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface Point {
  x: number;
  y: number;
}

const STIFFNESS = 320;
const DAMPING = 24;
// Passos curtos e iguais: o mesmo movimento em 60 ou 144 quadros por segundo.
const STEP = 1 / 240;

export function pushed(
  value: number,
  speed: number,
  goal: number,
  seconds: number,
  stiffness = STIFFNESS,
  damping = DAMPING,
): [value: number, speed: number] {
  const steps = Math.max(1, Math.round(seconds / STEP));
  const dt = seconds / steps;
  for (let i = 0; i < steps; i++) {
    speed += ((goal - value) * stiffness - speed * damping) * dt;
    value += speed * dt;
  }
  return [value, speed];
}

export function spring(from: Moving, goal: Point, seconds: number): Moving {
  const [x, vx] = pushed(from.x, from.vx, goal.x, seconds);
  const [y, vy] = pushed(from.y, from.vy, goal.y, seconds);
  return { x, y, vx, vy };
}

export const still = (now: Moving, goal: Point): boolean =>
  Math.abs(now.x - goal.x) + Math.abs(now.y - goal.y) < 0.05 &&
  Math.abs(now.vx) + Math.abs(now.vy) < 1;
