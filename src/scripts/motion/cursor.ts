import { gsap } from "gsap";
import {
  cursorShape,
  cursorTarget,
  magnet,
  type CursorTarget,
} from "@/lib/motion";

// Cursor próprio (global.css): um anel com um ponto rubi que segue a seta, sem escondê-la,
// e toma a forma do que está embaixo. Só com mouse; o motor não liga com movimento
// reduzido. Os valores vão pelo CSSOM (GSAP), que a CSP permite.

const px = (n: number) => `${n}px`;

const sizeOf = ({
  width,
  height,
  borderRadius,
}: {
  width: number;
  height: number;
  borderRadius: number;
}) => ({
  width: px(width),
  height: px(height),
  borderRadius: px(borderRadius),
});

export function startCursor(): () => void {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) {
    return () => undefined;
  }

  const ring = document.createElement("div");
  ring.className = "cursor";
  ring.setAttribute("aria-hidden", "true");
  const core = document.createElement("span");
  core.className = "cursor-core";
  const label = document.createElement("span");
  label.className = "cursor-label";
  ring.append(core, label);
  document.body.append(ring);

  gsap.set(ring, { xPercent: -50, yPercent: -50 });
  const follow = { duration: 0.25, ease: "power3" };
  const xTo = gsap.quickTo(ring, "x", follow);
  const yTo = gsap.quickTo(ring, "y", follow);

  const pointer = { x: 0, y: 0 };
  let shown = false;
  let kind: CursorTarget = "none";
  let size = "";
  let frame = 0;

  const opacity = () => (shown ? (kind === "big" ? 0.6 : 1) : 0);
  const fade = () =>
    gsap.to(ring, { opacity: opacity(), duration: 0.2, overwrite: "auto" });

  // Olha o que está sob o ponteiro (o anel não recebe eventos) e ajusta lugar e forma.
  function update(jump = false) {
    const el = document.elementFromPoint(pointer.x, pointer.y);
    const next = cursorTarget(el);
    const link =
      next === "link" ? el!.closest("a, button, [role=button]") : null;
    const rect = link?.getBoundingClientRect();
    const at = rect ? magnet(pointer, rect) : pointer;
    if (jump) {
      xTo(at.x, at.x);
      yTo(at.y, at.y);
    } else {
      xTo(at.x);
      yTo(at.y);
    }

    const shape = cursorShape(next, rect);
    const nextSize = `${next} ${shape.width} ${shape.height}`;
    if (nextSize === size) return;
    size = nextSize;
    kind = next;
    ring.dataset["kind"] = next;
    if (next === "cover") {
      label.textContent =
        el!.closest<HTMLElement>("[data-cursor-label]")?.dataset[
          "cursorLabel"
        ] ?? "";
    }
    const morph: gsap.TweenVars = {
      duration: 0.35,
      ease: "power3.out",
      overwrite: "auto",
    };
    gsap.to(ring, { ...sizeOf(shape), ...morph });
    gsap.to(core, { ...sizeOf(shape.core), ...morph });
    fade();
  }

  // A página anda sob o ponteiro parado: refaz no próximo quadro.
  function schedule() {
    if (frame || !shown) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (shown) update();
    });
  }

  const press = (scale: number, duration: number) =>
    gsap.to(ring, { scale, duration, ease: "power3.out" });

  const abort = new AbortController();
  const options = { signal: abort.signal, passive: true };
  addEventListener(
    "pointermove",
    (event) => {
      // Tela de toque em computador com mouse: o dedo não move o cursor.
      if (event.pointerType === "touch") return;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      const entering = !shown;
      shown = true;
      update(entering);
      if (entering) fade();
    },
    options,
  );
  addEventListener(
    "pointerdown",
    (event) => {
      if (event.pointerType !== "touch") press(0.85, 0.12);
    },
    options,
  );
  for (const type of ["pointerup", "pointercancel"] as const) {
    addEventListener(
      type,
      () => {
        press(1, 0.25);
        // O clique pode ter trocado o que está embaixo.
        schedule();
      },
      options,
    );
  }
  addEventListener("scroll", schedule, options);
  document.documentElement.addEventListener(
    "pointerleave",
    () => {
      shown = false;
      fade();
    },
    options,
  );

  return () => {
    abort.abort();
    cancelAnimationFrame(frame);
    gsap.killTweensOf([ring, core]);
    ring.remove();
  };
}
