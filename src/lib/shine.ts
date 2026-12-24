interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Point {
  x: number;
  y: number;
}

// Distância em que a luz já chega de lado; mais perto que isso ela fica por cima da pedra.
const NEAR = 90;

// De que lado vem a luz do ponteiro para uma pedra: -1 a 1 em cada eixo, zero bem em cima.
export function lightOn(box: Box, pointer: Point): Point {
  const x = pointer.x - (box.left + box.width / 2);
  const y = pointer.y - (box.top + box.height / 2);
  const reach = Math.max(Math.hypot(x, y), NEAR);
  return { x: x / reach, y: y / reach };
}
