import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { isAtInitialHash, startAnchors } from "./anchors";
import { startChapters } from "./chapters";
import { startCursor } from "./cursor";
import { startEffects } from "./effects";
import { holdReading, keepReading } from "./reading";

// Áreas com rolagem própria, onde o Lenis não toca na roda (além de quem leva o atributo
// data-lenis-prevent, como a lista da paleta ⌘K). Por seletor porque o <pre> dos estudos
// de caso vem do Markdown.
const NESTED_SCROLL = "pre, textarea, .overflow-x-auto, .diagram-scroll";

// Motor do movimento: o Lenis suaviza a rolagem da própria janela (por isso não precisa
// de scrollerProxy) e o relógio do GSAP é o único requestAnimationFrame dos dois.
// https://github.com/darkroomengineering/lenis#gsap-scrolltrigger
export function start() {
  gsap.registerPlugin(ScrollTrigger);

  // Cada passo empilha o próprio desfazer, e o destroy roda a pilha de trás para a frente:
  // vale com o motor inteiro ou parado no meio, e chamar de novo não faz nada.
  const undo: (() => void)[] = [];
  const destroy = () => {
    while (undo.length > 0) undo.pop()!();
  };

  try {
    // syncTouch desligado: no toque a rolagem continua a nativa.
    const lenis = new Lenis({
      syncTouch: false,
      autoRaf: false,
      prevent: (node) => node.matches(NESTED_SCROLL),
      // Shift + roda é rolagem horizontal: fica com o navegador (o Lenis a leria como
      // vertical).
      virtualScroll: ({ event }) => !event.shiftKey,
    });
    undo.push(() => lenis.destroy());
    lenis.on("scroll", ScrollTrigger.update);

    // O ticker conta em segundos, o Lenis em milissegundos.
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    // Sem a compensação de atraso, a rolagem não "pula" depois de um quadro lento.
    gsap.ticker.lagSmoothing(0);
    undo.push(() => {
      gsap.ticker.remove(tick);
      // Volta ao padrão do GSAP.
      gsap.ticker.lagSmoothing(500, 33);
    });

    document.documentElement.classList.add("motion-on");
    window.__motion = {
      lenis,
      // O Lenis só remede a página com atraso: sem o resize ele pararia no limite antigo.
      refresh() {
        lenis.resize();
        ScrollTrigger.refresh();
      },
      destroy,
    };
    undo.push(() => {
      document.documentElement.classList.remove("motion-on");
      delete window.__motion;
    });
    // Desempilha depois dos efeitos: o revert deles solta as seções presas primeiro.
    undo.push(() => {
      for (const trigger of ScrollTrigger.getAll()) trigger.kill();
    });

    // Medidos antes das seções presas, que empurram o conteúdo para baixo.
    const atHash = isAtInitialHash();
    const restoreReading = atHash ? undefined : holdReading();
    undo.push(startEffects());
    undo.push(startChapters());
    undo.push(startCursor());
    undo.push(keepReading());

    // Depois do window.__motion (a rolagem passa por ele) e com as posições já medidas.
    ScrollTrigger.refresh();
    restoreReading?.();
    undo.push(startAnchors(atHash));
  } catch (error) {
    destroy();
    throw error;
  }
}
