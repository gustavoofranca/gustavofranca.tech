import {
  bendMap,
  prismMap,
  type Arrows,
  type Cut,
  type Shape,
} from "@/lib/glass";

// O filtro que entorta a página atrás de um elemento: `backdrop-filter: url(#…)` com um
// feDisplacementMap. Só o Chromium aceita isso no fundo; nos outros o vidro fica com brilho e
// sombra, sem entortar. No toque fica de fora: custa caro no celular.
export const REFRACTS =
  "userAgentData" in navigator && matchMedia("(pointer: fine)").matches;

export interface Look extends Cut {
  // O quanto as cores se separam na beirada, em px. Zero poupa duas passadas do filtro.
  prism: number;
}

const NS = "http://www.w3.org/2000/svg";
const MOVE = { xChannelSelector: "R", yChannelSelector: "G" };
const ONLY = {
  red: "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0",
  green: "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0",
  blue: "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0",
};

let defs: SVGSVGElement | undefined;
const made = new Map<string, string>();

function node(
  parent: Element,
  name: string,
  attributes: Record<string, string | number>,
) {
  const element = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attributes)) {
    element.setAttribute(key, String(value));
  }
  parent.append(element);
  return element;
}

function toImage({ pixels }: Arrows, { width, height }: Shape): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas
    .getContext("2d")!
    .putImageData(new ImageData(pixels, width, height), 0, 0);
  return canvas.toDataURL();
}

// O `url(#…)` do vidro deste tamanho, feito uma vez só.
export function refraction(box: Shape, look: Look): string {
  // Tamanho par: textos quase iguais dividem o mesmo mapa.
  const shape = {
    width: Math.max(2, Math.round(box.width / 2) * 2),
    height: Math.max(2, Math.round(box.height / 2) * 2),
    radius: Math.round(box.radius),
    bevel: box.bevel,
  };
  const key = JSON.stringify([shape, look]);
  const known = made.get(key);
  if (known) return known;

  if (!defs?.isConnected) {
    defs = document.createElementNS(NS, "svg");
    defs.setAttribute("class", "glass-defs");
    defs.setAttribute("aria-hidden", "true");
    document.body.append(defs);
  }
  const id = `glass-${made.size}`;
  const { width, height } = shape;
  const whole = { x: 0, y: 0, width, height };
  const filter = node(defs, "filter", {
    id,
    ...whole,
    filterUnits: "userSpaceOnUse",
    "color-interpolation-filters": "sRGB",
  });
  const bend = bendMap(shape, look);
  node(filter, "feImage", {
    ...whole,
    href: toImage(bend, shape),
    result: "bend",
  });
  node(filter, "feDisplacementMap", {
    in: "SourceGraphic",
    in2: "bend",
    scale: 2 * bend.reach,
    ...MOVE,
    result: "bent",
  });
  if (look.prism) splitColors(filter, shape, look);

  const url = `url(#${id})`;
  made.set(key, url);
  return url;
}

function splitColors(filter: Element, shape: Shape, look: Look) {
  const { width, height } = shape;
  const whole = { x: 0, y: 0, width, height };
  // Vermelho e azul são lidos um pouco para cada lado, ao longo da beirada.
  node(filter, "feImage", {
    ...whole,
    href: toImage(prismMap(shape, look.edge), shape),
    result: "prism",
  });
  const color = (name: keyof typeof ONLY, scale: number) => {
    node(filter, "feDisplacementMap", {
      in: "bent",
      in2: "prism",
      scale,
      ...MOVE,
    });
    node(filter, "feColorMatrix", { values: ONLY[name], result: name });
  };
  color("red", -2 * look.prism);
  color("green", 0);
  color("blue", 2 * look.prism);
  const add = { operator: "arithmetic", k2: 1, k3: 1 };
  node(filter, "feComposite", { in: "red", in2: "green", ...add });
  node(filter, "feComposite", { in2: "blue", ...add });
}
