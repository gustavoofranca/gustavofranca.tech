import {
  around,
  aroundLink,
  aroundGem,
  chase,
  cursorKind,
  settled,
  type Box,
} from "@/lib/cursor";

// Cursor próprio (global.css): o ponto rubi é o ponteiro, sem atraso nenhum; o anel vem
// atrás e toma a forma do que está embaixo. Só com mouse. Valores pelo CSSOM, que a CSP
// permite.

const LINK = "a, button, summary, label, [role=button], [role=option]";
const BEVEL = CSS.supports("corner-shape", "bevel");
const clear = (color: string) =>
  /^(transparent|rgba\(.*, 0\)|.*\/ 0\))$/.test(color);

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
    return aroundLink(box, at, {
      radius: parseFloat(style.borderTopLeftRadius) || 0,
      bevel: BEVEL && style.getPropertyValue("corner-shape").includes("bevel"),
    });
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

  const ring = document.createElement("div");
  ring.className = "cursor-ring";
  const label = document.createElement("span");
  label.className = "cursor-label";
  ring.append(label);
  const dot = document.createElement("div");
  dot.className = "cursor-dot";
  for (const part of [ring, dot]) {
    part.setAttribute("aria-hidden", "true");
    part.style.opacity = "0";
    document.body.append(part);
  }

  const at = { x: 0, y: 0 };
  let shown = false;
  let pressed = false;
  let now: Box = around(at);
  let goal: Box = now;
  let frame = 0;
  let last = 0;

  function aim(el: Element | null) {
    let kind = cursorKind(el);
    const link = kind === "link" ? el!.closest(LINK) : null;
    const box = link && outline(link, at);
    if (link && !box) kind = "none";
    goal = box ?? (kind === "gem" ? aroundGem(at) : around(at));
    if (ring.dataset["kind"] !== kind) {
      ring.dataset["kind"] = kind;
      dot.dataset["kind"] = kind;
      if (kind === "gem") {
        label.textContent =
          el!.closest<HTMLElement>("[data-cursor-label]")?.dataset[
            "cursorLabel"
          ] ?? "";
      }
    }
    const visible = shown && kind !== "text" ? "1" : "0";
    ring.style.opacity = visible;
    dot.style.opacity = visible;
  }

  function draw() {
    const scale = pressed ? (ring.dataset["kind"] === "link" ? 0.97 : 0.8) : 1;
    ring.style.width = `${now.width}px`;
    ring.style.height = `${now.height}px`;
    ring.style.borderRadius = `${now.radius}px`;
    ring.style.setProperty("corner-shape", goal.bevel ? "bevel" : "round");
    ring.style.transform = `translate(${now.x - now.width / 2}px, ${now.y - now.height / 2}px) scale(${scale})`;
  }

  function tick(time: number) {
    frame = 0;
    const seconds = last ? Math.min(0.05, (time - last) / 1000) : 0.016;
    last = time;
    now = chase(now, goal, seconds);
    if (settled(now, goal)) now = goal;
    draw();
    if (now === goal) last = 0;
    else frame = requestAnimationFrame(tick);
  }

  const run = () => {
    if (!frame) frame = requestAnimationFrame(tick);
  };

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

  const abort = new AbortController();
  const quiet = { signal: abort.signal, passive: true };
  addEventListener(
    "pointermove",
    (event) => {
      // Tela de toque em computador com mouse: o dedo não move o cursor.
      if (event.pointerType === "touch") return;
      at.x = event.clientX;
      at.y = event.clientY;
      // `translate` e não `transform`: a propriedade `scale` (global.css) se aplica por fora
      // do `transform` e encolheria também a posição, levando o ponto para longe.
      dot.style.translate = `${at.x}px ${at.y}px`;
      const entering = !shown;
      shown = true;
      aim(event.target instanceof Element ? event.target : null);
      if (entering) {
        now = goal;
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
  // O elemento sob o ponteiro terminou de se mexer: o anel encaixa de novo.
  addEventListener("transitionend", recheck, quiet);
  document.documentElement.addEventListener(
    "pointerleave",
    () => {
      shown = false;
      aim(null);
    },
    quiet,
  );

  return () => {
    abort.abort();
    cancelAnimationFrame(frame);
    cancelAnimationFrame(queued);
    document.documentElement.classList.remove("cursor-on");
    ring.remove();
    dot.remove();
  };
}
