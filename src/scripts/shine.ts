import { lightOn } from "@/lib/shine";

// A luz dos botões lapidados (buttons.css) segue o ponteiro, como a do rubi. Só com mouse.
export function startShine(): () => void {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) {
    return () => undefined;
  }
  // Coleção viva: os botões das ilhas entram sozinhos.
  const buttons = document.getElementsByClassName("gem-button");
  const abort = new AbortController();
  const at = { x: 0, y: 0 };
  let frame = 0;

  function draw() {
    frame = 0;
    // Primeiro lê tudo, depois escreve: uma conta de layout por quadro.
    const lights = [...buttons].map((button) => {
      const box = button.getBoundingClientRect();
      const seen = box.bottom > 0 && box.top < innerHeight && box.width > 0;
      return seen ? lightOn(box, at) : null;
    });
    lights.forEach((light, i) => {
      const button = buttons[i];
      if (!light || !(button instanceof HTMLElement)) return;
      button.style.setProperty("--lx", light.x.toFixed(2));
      button.style.setProperty("--ly", light.y.toFixed(2));
    });
  }

  addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType === "touch") return;
      at.x = event.clientX;
      at.y = event.clientY;
      if (!frame) frame = requestAnimationFrame(draw);
    },
    { signal: abort.signal, passive: true },
  );

  return () => {
    abort.abort();
    cancelAnimationFrame(frame);
    for (const button of buttons) {
      if (!(button instanceof HTMLElement)) continue;
      button.style.removeProperty("--lx");
      button.style.removeProperty("--ly");
    }
  };
}
