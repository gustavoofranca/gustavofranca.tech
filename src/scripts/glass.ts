import { isBevel } from "@/lib/glass";
import { still, spring, type Moving } from "@/lib/motion";
import { gapTo, lean, lightOn } from "@/lib/shine";
import { REFRACTS, refraction } from "./refract";

// Botões de vidro (glass.css): a página entorta na beirada do claro, o brilho segue o ponteiro, a luz
// rubi entra no vidro onde ele está e o botão se inclina para quem chega perto. Só com mouse.

const LOOK = { edge: 13, thick: 16, gap: 10, zoom: 1, prism: 0 };
// A partir desta distância o botão já se mexe na direção do ponteiro.
const REACH = 34;
// E a partir desta a luz o acompanha.
const LIT = 220;

interface Pull extends Moving {
  goal: { x: number; y: number };
}

export function startGlass(): () => void {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) {
    return () => undefined;
  }
  // Coleção viva: os botões das ilhas entram sozinhos.
  const live = document.getElementsByClassName("glass-button");
  const buttons = () =>
    [...live].filter((el): el is HTMLElement => el instanceof HTMLElement);
  const pulls = new Map<HTMLElement, Pull>();
  const abort = new AbortController();
  const at = { x: -1e4, y: -1e4 };
  let frame = 0;
  let last = 0;
  let moved = false;

  const sizes = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      if (!(target instanceof HTMLElement) || !target.offsetWidth) continue;
      const style = getComputedStyle(target);
      const url = refraction(
        {
          width: target.offsetWidth,
          height: target.offsetHeight,
          radius: Math.min(
            parseFloat(style.borderTopLeftRadius) || 0,
            target.offsetHeight / 2,
          ),
          bevel: isBevel(style.getPropertyValue("corner-shape")),
        },
        LOOK,
      );
      target.style.backdropFilter = `${url} var(--glass-frost)`;
    }
  });
  // Só o vidro claro: o rubi é quase opaco, e entortar o que está atrás dele custaria
  // quadros sem aparecer.
  if (REFRACTS) {
    for (const button of buttons()) {
      if (button.dataset["glass"]) sizes.observe(button);
    }
  }

  function follow() {
    // Primeiro lê tudo, depois escreve: uma conta de layout por quadro.
    const seen = buttons().flatMap((button) => {
      const box = button.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight || !box.width) return [];
      const pull = pulls.get(button);
      // A caixa sem o quanto o ímã já puxou, senão o botão correria atrás de si mesmo.
      const rest = {
        left: box.left - (pull?.x ?? 0),
        top: box.top - (pull?.y ?? 0),
        width: box.width,
        height: box.height,
      };
      return { button, box, rest, gap: gapTo(rest, at) };
    });
    const nearest = seen.reduce<(typeof seen)[number] | undefined>(
      (best, one) => (best && best.gap <= one.gap ? best : one),
      undefined,
    );
    for (const { button, box, rest, gap } of seen) {
      if (gap < LIT) {
        // Mais longe que isso a luz fica onde estava: redesenhar sombra custa quadros.
        const light = lightOn(rest, at);
        for (const [name, value] of [
          ["--lx", light.x],
          ["--ly", light.y],
        ] as const) {
          const text = (Math.round(value * 20) / 20).toFixed(2);
          if (button.style.getPropertyValue(name) !== text) {
            button.style.setProperty(name, text);
          }
        }
      }
      const mine = button === nearest?.button && gap < REACH;
      const goal =
        mine && !button.matches(":disabled")
          ? lean(rest, at, 1 - gap / REACH)
          : { x: 0, y: 0 };
      if (mine) {
        const x = at.x - box.left - box.width / 2;
        const y = at.y - box.top - box.height / 2;
        button.style.setProperty("--px", `${x.toFixed(1)}px`);
        button.style.setProperty("--py", `${y.toFixed(1)}px`);
      }
      const pull = pulls.get(button);
      if (pull) pull.goal = goal;
      else if (goal.x || goal.y) {
        pulls.set(button, { x: 0, y: 0, vx: 0, vy: 0, goal });
      }
    }
  }

  function tick(time: number) {
    frame = 0;
    const seconds = last ? Math.min(0.05, (time - last) / 1000) : 0.016;
    last = time;
    if (moved) follow();
    moved = false;
    for (const [button, pull] of pulls) {
      Object.assign(pull, spring(pull, pull.goal, seconds));
      const label = button.querySelector<HTMLElement>(".glass-label");
      const done = still(pull, pull.goal);
      if (done && !pull.goal.x && !pull.goal.y) {
        pulls.delete(button);
        button.style.translate = "";
        if (label) label.style.translate = "";
        continue;
      }
      button.style.translate = `${pull.x.toFixed(2)}px ${pull.y.toFixed(2)}px`;
      // O texto anda um pouco mais que a peça: parece estar acima dela.
      if (label) {
        label.style.translate = `${(pull.x * 0.45).toFixed(2)}px ${(pull.y * 0.45).toFixed(2)}px`;
      }
    }
    const busy = [...pulls.values()].some((pull) => !still(pull, pull.goal));
    if (busy) run();
    else last = 0;
  }

  function run() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  const quiet = { signal: abort.signal, passive: true };
  addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType === "touch") return;
      at.x = event.clientX;
      at.y = event.clientY;
      moved = true;
      run();
    },
    quiet,
  );
  addEventListener(
    "scroll",
    () => {
      moved = true;
      run();
    },
    quiet,
  );
  document.documentElement.addEventListener(
    "pointerleave",
    () => {
      at.x = at.y = -1e4;
      moved = true;
      run();
    },
    quiet,
  );
  // O clique manda uma onda de luz do ponto em que tocou.
  addEventListener(
    "pointerdown",
    (event) => {
      const button =
        event.target instanceof Element &&
        event.target.closest<HTMLElement>(".glass-button:not(:disabled)");
      if (!button) return;
      button.animate(
        { scale: ["1", "5"], opacity: ["1", "0"] },
        {
          duration: 300,
          easing: "cubic-bezier(0.16, 1, 0.3, 1)",
          pseudoElement: "::after",
        },
      );
    },
    quiet,
  );

  return () => {
    abort.abort();
    sizes.disconnect();
    cancelAnimationFrame(frame);
    for (const button of buttons()) {
      for (const name of ["--lx", "--ly", "--px", "--py"]) {
        button.style.removeProperty(name);
      }
      button.style.translate = "";
      button.style.backdropFilter = "";
      const label = button.querySelector<HTMLElement>(".glass-label");
      if (label) label.style.translate = "";
    }
  };
}
