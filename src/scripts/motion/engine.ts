import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { isAtInitialHash, startAnchors } from "./anchors";
import { startChapters } from "./chapters";
import { startCursor } from "./cursor";
import { startEffects } from "./effects";

// Áreas com rolagem própria, onde o Lenis não toca na roda (além de quem leva o atributo
// data-lenis-prevent, como a lista da paleta ⌘K). Por seletor porque o <pre> dos estudos
// de caso vem do Markdown.
const NESTED_SCROLL = "pre, .overflow-x-auto, .diagram-scroll";

// Motor do movimento: o Lenis suaviza a rolagem da própria janela (por isso não precisa
// de scrollerProxy) e o relógio do GSAP é o único requestAnimationFrame dos dois.
// https://github.com/darkroomengineering/lenis#gsap-scrolltrigger
export function start() {
  gsap.registerPlugin(ScrollTrigger);

  // syncTouch desligado: no toque a rolagem continua a nativa.
  const lenis = new Lenis({
    syncTouch: false,
    autoRaf: false,
    prevent: (node) => node.matches(NESTED_SCROLL),
    // Shift + roda é rolagem horizontal: fica com o navegador (o Lenis a leria como
    // vertical).
    virtualScroll: ({ event }) => !event.shiftKey,
  });
  lenis.on("scroll", ScrollTrigger.update);

  // O ticker conta em segundos, o Lenis em milissegundos.
  const tick = (time: number) => lenis.raf(time * 1000);
  gsap.ticker.add(tick);
  // Sem a compensação de atraso, a rolagem não "pula" depois de um quadro lento.
  gsap.ticker.lagSmoothing(0);

  document.documentElement.classList.add("motion-on");

  window.__motion = {
    lenis,
    // O Lenis só remede a página com atraso: sem o resize ele pararia no limite antigo.
    refresh() {
      lenis.resize();
      ScrollTrigger.refresh();
    },
    destroy() {
      // Antes: o revert solta as seções presas e limpa os estilos.
      stopEffects();
      for (const trigger of ScrollTrigger.getAll()) trigger.kill();
      gsap.ticker.remove(tick);
      // Volta ao padrão do GSAP.
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
      document.documentElement.classList.remove("motion-on");
      stopAnchors();
      stopChapters();
      stopCursor();
      delete window.__motion;
    },
  };

  // Medido antes das seções presas, que empurram o alvo da âncora para baixo.
  const atHash = isAtInitialHash();
  const stopEffects = startEffects();
  const stopChapters = startChapters();
  const stopCursor = startCursor();

  // Depois do window.__motion (a rolagem passa por ele) e com as posições já medidas.
  ScrollTrigger.refresh();
  const stopAnchors = startAnchors(atHash);
}
