// Caixa de peças: a única forma da cena é uma caixa de cantos arredondados que também vira
// disco, cilindro, cápsula e esfera (só mudam as medidas). Cada escultura é uma função que
// monta as peças a cada quadro. Sem DOM nem WebGL: os testes usam direto.

export type Tone = "ruby" | "deep" | "ink" | "paper" | "stone";
export type Rgb = readonly [number, number, number];
export type Tones = Readonly<Record<Tone, Rgb>>;
export type Quat = readonly [number, number, number, number];

export interface Piece {
  x: number;
  y: number;
  z: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  // Meias medidas.
  hx: number;
  hy: number;
  hz: number;
  // Raio dos cantos no plano da frente e raio do chanfro das arestas.
  corner: number;
  edge: number;
  // Curvatura (1/raio): dobra a peça em arco. Inclinação: vira letra com perna torta.
  bend: number;
  lean: number;
  red: number;
  green: number;
  blue: number;
}

export interface Look {
  corner?: number;
  edge?: number;
  bend?: number;
  lean?: number;
  rx?: number;
  ry?: number;
  rz?: number;
}

export interface Place {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  scale?: number;
}

export function emptyPiece(): Piece {
  return {
    x: 0,
    y: 0,
    z: 0,
    qx: 0,
    qy: 0,
    qz: 0,
    qw: 1,
    hx: 0,
    hy: 0,
    hz: 0,
    corner: 0,
    edge: 0,
    bend: 0,
    lean: 0,
    red: 0,
    green: 0,
    blue: 0,
  };
}

export function multiply(a: Quat, b: Quat): Quat {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
}

// Giro em Y, depois X, depois Z (guinada, inclinação, rolagem), em radianos.
export function turn(rx = 0, ry = 0, rz = 0): Quat {
  const yaw: Quat = [0, Math.sin(ry / 2), 0, Math.cos(ry / 2)];
  const pitch: Quat = [Math.sin(rx / 2), 0, 0, Math.cos(rx / 2)];
  const roll: Quat = [0, 0, Math.sin(rz / 2), Math.cos(rz / 2)];
  return multiply(multiply(yaw, pitch), roll);
}

export function rotate(
  q: Quat,
  x: number,
  y: number,
  z: number,
): [number, number, number] {
  const tx = 2 * (q[1] * z - q[2] * y);
  const ty = 2 * (q[2] * x - q[0] * z);
  const tz = 2 * (q[0] * y - q[1] * x);
  return [
    x + q[3] * tx + q[1] * tz - q[2] * ty,
    y + q[3] * ty + q[2] * tx - q[0] * tz,
    z + q[3] * tz + q[0] * ty - q[1] * tx,
  ];
}

interface Frame {
  x: number;
  y: number;
  z: number;
  q: Quat;
  scale: number;
}

const ROOT: Frame = { x: 0, y: 0, z: 0, q: [0, 0, 0, 1], scale: 1 };

export class Kit {
  readonly pieces: Piece[];
  count = 0;
  private frame = ROOT;

  constructor(
    size: number,
    private readonly tones: Tones,
  ) {
    this.pieces = Array.from({ length: size }, emptyPiece);
  }

  reset(): void {
    this.count = 0;
    this.frame = ROOT;
  }

  // Tudo o que `build` montar fica preso a este lugar (um braço, a cabeça, a lupa).
  group(place: Place, build: () => void): void {
    const outer = this.frame;
    const [x, y, z] = rotate(
      outer.q,
      (place.x ?? 0) * outer.scale,
      (place.y ?? 0) * outer.scale,
      (place.z ?? 0) * outer.scale,
    );
    this.frame = {
      x: outer.x + x,
      y: outer.y + y,
      z: outer.z + z,
      q: multiply(outer.q, turn(place.rx, place.ry, place.rz)),
      scale: outer.scale * (place.scale ?? 1),
    };
    build();
    this.frame = outer;
  }

  // Largura, altura e profundidade inteiras, com o centro em (x, y, z).
  box(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    tone: Tone | Rgb,
    look: Look = {},
  ): void {
    const piece = this.pieces[this.count];
    if (!piece) return;
    this.count += 1;
    const { frame } = this;
    const at = rotate(
      frame.q,
      x * frame.scale,
      y * frame.scale,
      z * frame.scale,
    );
    const q =
      look.rx || look.ry || look.rz
        ? multiply(frame.q, turn(look.rx, look.ry, look.rz))
        : frame.q;
    const least = Math.max(0, Math.min(width, height, depth) / 2);
    const edge = Math.min(look.edge ?? least * 0.24, least);
    const corner = Math.min(
      Math.max(look.corner ?? edge, edge),
      Math.max(0, Math.min(width, height) / 2),
    );
    const color = typeof tone === "string" ? this.tones[tone] : tone;
    piece.x = frame.x + at[0];
    piece.y = frame.y + at[1];
    piece.z = frame.z + at[2];
    [piece.qx, piece.qy, piece.qz, piece.qw] = q;
    piece.hx = (width / 2) * frame.scale;
    piece.hy = (height / 2) * frame.scale;
    piece.hz = (depth / 2) * frame.scale;
    piece.corner = corner * frame.scale;
    piece.edge = edge * frame.scale;
    piece.bend = (look.bend ?? 0) / frame.scale;
    piece.lean = look.lean ?? 0;
    [piece.red, piece.green, piece.blue] = color;
  }

  ball(x: number, y: number, z: number, size: number, tone: Tone | Rgb): void {
    this.box(x, y, z, size, size, size, tone, {
      corner: size / 2,
      edge: size / 2,
    });
  }

  // Disco de frente para quem olha; `rx: Math.PI / 2` deita.
  disc(
    x: number,
    y: number,
    z: number,
    size: number,
    depth: number,
    tone: Tone | Rgb,
    look: Look = {},
  ): void {
    this.box(x, y, z, size, size, depth, tone, { corner: size / 2, ...look });
  }

  // Cápsula entre dois pontos do plano (x, y): braço, cabo, haste.
  rod(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    z: number,
    thick: number,
    tone: Tone | Rgb,
  ): void {
    const length = Math.hypot(x1 - x0, y1 - y0) + thick;
    this.box((x0 + x1) / 2, (y0 + y1) / 2, z, thick, length, thick, tone, {
      corner: thick / 2,
      edge: thick / 2,
      rz: Math.atan2(x0 - x1, y1 - y0),
    });
  }

  // Pedaço de aro: uma peça dobrada, com o centro da curva em (x, y).
  arc(
    x: number,
    y: number,
    z: number,
    radius: number,
    thick: number,
    depth: number,
    from: number,
    to: number,
    seam: number,
    tone: Tone | Rgb,
    look: Look = {},
  ): void {
    const middle = (from + to) / 2;
    this.box(
      x + Math.cos(middle) * radius,
      y + Math.sin(middle) * radius,
      z,
      thick,
      radius * (to - from) - seam,
      depth,
      tone,
      { ...look, bend: 1 / radius, rz: middle },
    );
  }

  // Aro de blocos encostados.
  ring(
    x: number,
    y: number,
    z: number,
    radius: number,
    thick: number,
    depth: number,
    parts: number,
    tone: Tone | Rgb,
    from = 0,
    to = Math.PI * 2,
  ): void {
    const step = (to - from) / parts;
    for (let i = 0; i < parts; i += 1) {
      this.arc(
        x,
        y,
        z,
        radius,
        thick,
        depth,
        from + step * i,
        from + step * (i + 1),
        thick * 0.05,
        tone,
        { edge: Math.min(thick, depth) * 0.2 },
      );
    }
  }
}

export const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const span = (n: number, from: number, to: number) =>
  clamp01((n - from) / (to - from));
export const smooth = (n: number) => n * n * (3 - 2 * n);
// Chega passando um pouco do ponto: é o que dá peso de peça encaixando.
export const overshoot = (n: number) =>
  1 + 2.2 * (n - 1) ** 3 + 1.2 * (n - 1) ** 2;

// Sorteio fixo por índice: a mesma peça treme sempre igual.
export function chance(index: number, salt = 0): number {
  const n = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
