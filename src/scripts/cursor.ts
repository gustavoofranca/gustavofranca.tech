import {
  around,
  aroundLabel,
  aroundLarge,
  aroundLink,
  cursorKind,
  follow,
  over,
  resting,
  settled,
  stretch,
  wraps,
  type Box,
  type Corner,
  type CursorKind,
} from "@/lib/cursor";
import { isBevel } from "@/lib/glass";
import { REFRACTS, refraction, type Look } from "./refract";

// Cursor próprio (glass.css): o ponto rubi é o ponteiro, sem atraso nenhum; a lente de vidro
// vem atrás, entorta a página e toma a forma do que está embaixo. Só com mouse. Valores pelo
// CSSOM, que a CSP permite.

const LINK = "a, button, summary, label, [role=button], [role=option]";
const DROP: Look = { edge: 11, thick: 12, gap: 5, zoom: 1.15, prism: 1.5 };
const LOOKS: Partial<Record<CursorKind, Look>> = {
  none: DROP,
  // Sobre letras pequenas só a beirada entorta: o meio fica como está.
  link: { edge: 8, thick: 9, gap: 6, zoom: 1, prism: 1.5 },
  cover: { edge: 16, thick: 20, gap: 14, zoom: 1, prism: 2.5 },
  gem: { edge: 26, thick: 32, gap: 16, zoom: 1.2, prism: 4 },
  word: { edge: 34, thick: 40, gap: 18, zoom: 1.3, prism: 5 },
};
const clear = (color: string) =>
  /^(transparent|rgba\(.*, 0\)|.*\/ 0\))$/.test(color);

function cornerOf(style: CSSStyleDeclaration): Corner {
  return {
    radius: parseFloat(style.borderTopLeftRadius) || 0,
    bevel: isBevel(style.getPropertyValue("corner-shape")),
  };
}

// Com fundo ou borda em volta, a caixa do link com os cantos dela; sem, só as letras (a área
// de clique tem folga de sobra). Fora do retângulo do próprio link (área estendida, como o
// cartão inteiro de /projetos) não há o que contornar.
function outline(link: Element, at: { x: number; y: number }): Box | null {
  const box = link.getBoundingClientRect();
  if (
    at.x < box.left ||
    at.x > box.right ||
    at.y < box.top ||
    at.y > box.bottom
  ) {
    return null;
  }
  const style = getComputedStyle(link);
  if (parseFloat(style.borderTopWidth) > 0 || !clear(style.backgroundColor)) {
    return aroundLink(box, at, cornerOf(style));
  }
  const range = document.createRange();
  range.selectNodeContents(link);
  const text = range.getBoundingClientRect();
  return aroundLink(text.width ? text : box, at);
}

export function startCursor(): () => void {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) {
    return () => undefined;
  }

  const lens = document.createElement("div");
  lens.className = "cursor-lens";
  const label = document.createElement("span");
  label.className = "cursor-label";
  lens.append(label);
  const dot = document.createElement("div");
  dot.className = "cursor-dot";
  for (const part of [lens, dot]) {
    part.setAttribute("aria-hidden", "true");
    part.style.opacity = "0";
    document.body.append(part);
  }

  const at = { x: 0, y: 0 };
  let shown = false;
  let pressed = false;
  let kind: CursorKind = "none";
  let goal: Box = around(at);
  let now = resting(goal);
  let frame = 0;
  let last = 0;

  function say(text: string | undefined) {
    if (text && label.textContent !== text) label.textContent = text;
  }

  function target(el: Element | null): [CursorKind, Box] {
    const found = cursorKind(el);
    if (!el) return ["none", around(at)];
    if (found === "glass") {
      const button = el.closest<HTMLElement>(".glass-button")!;
      const style = getComputedStyle(button);
      dot.style.setProperty(
        "--dot",
        button.dataset["glass"] ? "" : style.color,
      );
      return [found, over(button.getBoundingClientRect(), cornerOf(style))];
    }
    if (found === "link") {
      const box = outline(el.closest(LINK)!, at);
      if (box && wraps(box)) return [found, box];
    }
    const cover = el.closest<HTMLElement>("[data-cursor-cover]");
    if (cover) {
      say(cover.dataset["cursorCover"]);
      return ["cover", aroundLabel(at, label.offsetWidth)];
    }
    if (found === "gem") {
      say(
        el.closest<HTMLElement>("[data-cursor-label]")?.dataset["cursorLabel"],
      );
    }
    if (found === "gem" || found === "word") {
      return [found, aroundLarge(at, found)];
    }
    return [found === "text" ? "text" : "none", around(at)];
  }

  function aim(el: Element | null) {
    const before = goal;
    const [next, box] = target(el);
    goal = box;
    const changed = lens.dataset["kind"] !== next;
    if (changed) {
      kind = next;
      lens.dataset["kind"] = kind;
      dot.dataset["kind"] = kind;
    }
    const look = LOOKS[kind];
    if (
      REFRACTS &&
      look &&
      (changed || before.width !== box.width || before.height !== box.height)
    ) {
      const bend = refraction({ ...box, bevel: box.bevel ?? false }, look);
      // Atrás da etiqueta a página embaça, para as letras não brigarem.
      lens.style.backdropFilter = kind === "cover" ? `${bend} blur(5px)` : bend;
    }
    const visible = shown && kind !== "text";
    lens.style.opacity = visible && kind !== "glass" ? "1" : "0";
    dot.style.opacity = visible && kind !== "cover" ? "1" : "0";
  }

  function draw() {
    const { box } = now;
    const press = pressed ? (kind === "link" ? 0.97 : 0.86) : 1;
    // Só a gota solta estica; presa a um link ou com letras dentro, não.
    const drop = kind === "none" || kind === "word";
    const { angle, by } = drop ? stretch(now) : { angle: 0, by: 0 };
    lens.style.width = `${box.width}px`;
    lens.style.height = `${box.height}px`;
    lens.style.borderRadius = `${box.radius}px`;
    lens.style.setProperty("corner-shape", goal.bevel ? "bevel" : "round");
    lens.style.transform = `translate(${box.x - box.width / 2}px, ${box.y - box.height / 2}px) rotate(${angle}rad) scale(${press * (1 + by)}, ${press * (1 - by)}) rotate(${-angle}rad)`;
  }

  function tick(time: number) {
    frame = 0;
    const seconds = last ? Math.min(0.05, (time - last) / 1000) : 0.016;
    last = time;
    now = follow(now, goal, seconds);
    const done = settled(now, goal);
    if (done) now = resting(goal);
    draw();
    if (done) last = 0;
    else run();
  }

  function run() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  // A página anda sob o ponteiro parado: confere de novo no próximo quadro.
  let queued = 0;
  function recheck() {
    if (queued || !shown) return;
    queued = requestAnimationFrame(() => {
      queued = 0;
      aim(document.elementFromPoint(at.x, at.y));
      run();
    });
  }

  // Os tamanhos fixos da lente ficam prontos antes de serem usados: desenhar o mapa na hora
  // atrasaria o quadro em que ela cresce.
  if (REFRACTS) {
    for (const [size, look] of [
      ["none", DROP],
      ["gem", LOOKS.gem],
      ["word", LOOKS.word],
    ] as const) {
      const box = size === "none" ? around(at) : aroundLarge(at, size);
      if (look) {
        requestIdleCallback(() => refraction({ ...box, bevel: false }, look));
      }
    }
  }

  const abort = new AbortController();
  const quiet = { signal: abort.signal, passive: true };
  addEventListener(
    "pointermove",
    (event) => {
      // Tela de toque em computador com mouse: o dedo não move o cursor.
      if (event.pointerType === "touch") return;
      at.x = event.clientX;
      at.y = event.clientY;
      // `translate` e não `transform`: a propriedade `scale` (glass.css) se aplica por fora
      // do `transform` e encolheria também a posição, levando o ponto para longe.
      dot.style.translate = `${at.x}px ${at.y}px`;
      const entering = !shown;
      shown = true;
      aim(event.target instanceof Element ? event.target : null);
      if (entering) {
        now = resting(goal);
        document.documentElement.classList.add("cursor-on");
      }
      run();
    },
    quiet,
  );
  for (const [type, down] of [
    ["pointerdown", true],
    ["pointerup", false],
    ["pointercancel", false],
  ] as const) {
    addEventListener(
      type,
      () => {
        pressed = down;
        draw();
        // O clique pode ter trocado o que está embaixo.
        recheck();
      },
      quiet,
    );
  }
  addEventListener("scroll", recheck, quiet);
  // O elemento sob o ponteiro terminou de se mexer: a lente encaixa de novo.
  addEventListener("transitionend", recheck, quiet);
  function leave() {
    shown = false;
    aim(null);
  }
  document.documentElement.addEventListener("pointerleave", leave, quiet);
  // Dentro de um quadro de outro site (o Turnstile) a página não recebe o ponteiro.
  addEventListener(
    "pointerover",
    (event) => {
      if (event.target instanceof HTMLIFrameElement) leave();
    },
    quiet,
  );

  return () => {
    abort.abort();
    cancelAnimationFrame(frame);
    cancelAnimationFrame(queued);
    document.documentElement.classList.remove("cursor-on");
    lens.remove();
    dot.remove();
  };
}
