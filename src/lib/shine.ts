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

// Distância do ponteiro até a caixa; zero em cima dela.
export function gapTo(box: Box, pointer: Point): number {
  const x = Math.max(box.left - pointer.x, 0, pointer.x - box.left - box.width);
  const y = Math.max(box.top - pointer.y, 0, pointer.y - box.top - box.height);
  return Math.hypot(x, y);
}

// Com o crescimento do hover, ainda sobra espaço até o botão vizinho, que fica a 12 px.
const MOST = { x: 5, y: 4 };

// O quanto o botão cede na direção do ponteiro. `near` vai de 0, longe, a 1, em cima dele.
export function lean(box: Box, pointer: Point, near: number): Point {
  const pull = (distance: number, size: number, most: number) =>
    Math.max(-1, Math.min(1, distance / (size / 2))) * most * near;
  return {
    x: pull(pointer.x - box.left - box.width / 2, box.width, MOST.x),
    y: pull(pointer.y - box.top - box.height / 2, box.height, MOST.y),
  };
}
