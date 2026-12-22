import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

// Motor do movimento: o Lenis suaviza a rolagem da própria janela (por isso não precisa
// de scrollerProxy) e o relógio do GSAP é o único requestAnimationFrame dos dois.
// https://github.com/darkroomengineering/lenis#gsap-scrolltrigger
export function start() {
  gsap.registerPlugin(ScrollTrigger);

  // syncTouch desligado: no toque a rolagem continua a nativa.
  const lenis = new Lenis({ syncTouch: false, autoRaf: false });
  lenis.on("scroll", ScrollTrigger.update);

  // O ticker conta em segundos, o Lenis em milissegundos.
  const tick = (time: number) => lenis.raf(time * 1000);
  gsap.ticker.add(tick);
  // Sem a compensação de atraso, a rolagem não "pula" depois de um quadro lento.
  gsap.ticker.lagSmoothing(0);

  document.documentElement.classList.add("motion-on");

  window.__motion = {
    lenis,
    refresh: () => ScrollTrigger.refresh(),
    destroy() {
      for (const trigger of ScrollTrigger.getAll()) trigger.kill();
      gsap.ticker.remove(tick);
      // Volta ao padrão do GSAP.
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
      document.documentElement.classList.remove("motion-on");
      delete window.__motion;
    },
  };
}
