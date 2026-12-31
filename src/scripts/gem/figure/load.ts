import url from "@/assets/figure/figure.bin?url";
import colorUrl from "@/assets/figure/color.webp?url";
import reliefUrl from "@/assets/figure/relief.webp?url";

// Abre o boneco preparado por scripts/figure/bake.mjs: um gzip com um JSON (esqueleto e
// movimentos) e, depois dele, cada fluxo em diferenças, um eixo atrás do outro.

export interface Bone {
  name: string;
  // Posição do pai na lista (sempre antes do filho); -1 na raiz.
  parent: number;
  move: readonly number[];
  turn: readonly number[];
  // Três linhas da matriz que leva a malha ao osso.
  inverse: readonly number[];
}

export interface Clip {
  name: string;
  frames: number;
  seconds: number;
  // Ossos que mexem e, na mesma ordem, a rotação de cada um em cada quadro.
  moving: readonly number[];
  turns: readonly Int16Array[];
  // Onde está o quadril em cada quadro.
  stroll: Int16Array;
}

export interface FigureData {
  count: number;
  // Canto de baixo e tamanho da caixa que guarda as posições.
  low: readonly [number, number, number];
  span: number;
  position: Uint16Array<ArrayBuffer>;
  normal: Int8Array<ArrayBuffer>;
  uv: Uint16Array<ArrayBuffer>;
  joints: Uint8Array<ArrayBuffer>;
  weights: Uint8Array<ArrayBuffer>;
  index: Uint16Array<ArrayBuffer>;
  bones: readonly Bone[];
  clips: Readonly<Record<string, Clip>>;
}

type Stream =
  Uint8Array<ArrayBuffer> | Int8Array<ArrayBuffer> | Uint16Array<ArrayBuffer>;

interface About {
  count: number;
  corners: number;
  low: [number, number, number];
  span: number;
  bones: Bone[];
  clips: Omit<Clip, "turns" | "stroll">[];
}

export function unpack(bytes: Uint8Array): FigureData {
  const head = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true);
  const about = JSON.parse(
    new TextDecoder().decode(bytes.subarray(4, 4 + head)),
  ) as About;
  let at = 4 + head;
  function read<T extends Stream | Int16Array<ArrayBuffer>>(
    made: T,
    stride: number,
  ): T {
    const raw = new Uint8Array(made.buffer);
    const wide = made.BYTES_PER_ELEMENT;
    const each = made.length / stride;
    for (let k = 0; k < stride; k += 1) {
      for (let b = 0; b < wide; b += 1) {
        for (let i = 0; i < each; i += 1) {
          raw[(i * stride + k) * wide + b] = bytes[at]!;
          at += 1;
        }
      }
    }
    for (let i = stride; i < made.length; i += 1) {
      made[i]! += made[i - stride]!;
    }
    return made;
  }
  const { count, corners, low, span, bones } = about;
  const mesh = {
    position: read(new Uint16Array(count * 3), 3),
    normal: read(new Int8Array(count * 2), 2),
    uv: read(new Uint16Array(count * 2), 2),
    joints: read(new Uint8Array(count * 4), 4),
    weights: read(new Uint8Array(count * 4), 4),
    index: read(new Uint16Array(corners), 3),
  };
  const turns = about.clips.map(({ frames, moving }) =>
    moving.map(() => read(new Int16Array(frames * 4), 4)),
  );
  const frames = about.clips.reduce((sum, clip) => sum + clip.frames, 0);
  const strolls = read(new Int16Array(frames * 3), 3);
  let from = 0;
  const clips = about.clips.map((clip, i): [string, Clip] => {
    const stroll = strolls.subarray(from, from + clip.frames * 3);
    from += clip.frames * 3;
    return [clip.name, { ...clip, turns: turns[i]!, stroll }];
  });
  return {
    count,
    low,
    span,
    bones,
    ...mesh,
    clips: Object.fromEntries(clips),
  };
}

async function get(from: string): Promise<Response> {
  const answer = await fetch(from);
  if (!answer.ok || !answer.body) throw new Error("O boneco não chegou.");
  return answer;
}

const picture = async (from: string): Promise<ImageBitmap> =>
  createImageBitmap(await (await get(from)).blob(), {
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });

export interface FigureFiles {
  data: FigureData;
  color: ImageBitmap;
  relief: ImageBitmap;
}

export async function loadFigure(): Promise<FigureFiles> {
  const [body, color, relief] = await Promise.all([
    get(url),
    picture(colorUrl),
    picture(reliefUrl),
  ]);
  const open = body.body!.pipeThrough(new DecompressionStream("gzip"));
  const data = unpack(new Uint8Array(await new Response(open).arrayBuffer()));
  return { data, color, relief };
}
