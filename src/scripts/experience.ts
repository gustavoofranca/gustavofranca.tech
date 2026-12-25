import Lenis from "lenis";
import { startAnchors } from "./anchors";
import { startCursor } from "./cursor";
import { startWait } from "./gem/wait";
import { startHeader } from "./header";
import { startGlass } from "./glass";
import { startStory } from "./story";

// Áreas com rolagem própria, onde o Lenis não toca na roda (além de quem leva o atributo
// data-lenis-prevent, como a lista da paleta ⌘K). Por seletor porque o <pre> dos estudos
// de caso vem do Markdown.
const NESTED_SCROLL = "pre, textarea, .overflow-x-auto, .diagram-scroll";

export function start(): () => void {
  const undo: (() => void)[] = [];
  // Interrompida antes de a cena chegar, ela não pode ligar depois.
  let stopped = false;

  // syncTouch desligado: no toque a rolagem continua a nativa.
  const lenis = new Lenis({
    autoRaf: true,
    lerp: 0.12,
    syncTouch: false,
    prevent: (node) => node.matches(NESTED_SCROLL),
    // Shift + roda é rolagem horizontal: fica com o navegador.
    virtualScroll: ({ event }) => !event.shiftKey,
  });
  undo.push(() => lenis.destroy());
  undo.push(startAnchors(lenis));
  undo.push(startHeader());
  undo.push(startCursor());
  undo.push(startGlass());
  undo.push(startStory());

  if (document.querySelector("[data-gem]")) {
    const root = document.documentElement;
    const off = () => root.classList.remove("gem-on");
    const wait = startWait(root);
    undo.push(wait.end);
    import("./gem/director")
      .then(({ startGem }) => {
        wait.progress(0);
        return stopped ? null : startGem(off, wait.progress);
      })
      .then((stop) => {
        if (!stop) return;
        // Desligada enquanto a placa compilava.
        if (stopped) return stop();
        root.classList.add("gem-on");
        undo.push(off, stop);
      })
      // Sem WebGL ou sem o arquivo, fica a imagem parada.
      .catch(off)
      .finally(wait.end);
  }

  return () => {
    stopped = true;
    while (undo.length > 0) undo.pop()!();
  };
}
