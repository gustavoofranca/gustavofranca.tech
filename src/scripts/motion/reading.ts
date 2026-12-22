import { ScrollTrigger } from "gsap/ScrollTrigger";
import { pickAnchor, readingAnchor, type ReadingAnchor } from "@/lib/motion";
import { headerHeight } from "./anchors";
import { smoothScrollTo } from "./scroll";

// Mantém o capítulo em leitura quando as seções presas acima dele entram (recarregar,
// voltar, ou rolar antes do chunk chegar) ou mudam de tamanho (janela, zoom).

const key = () => `motion:lugar:${location.pathname}`;

const chapters = () => [
  ...document.querySelectorAll<HTMLElement>("[data-chapter]"),
];

const visibleAnchor = (): ReadingAnchor | null =>
  readingAnchor(
    chapters().map((el) => Math.round(el.getBoundingClientRect().top)),
    headerHeight() + 1,
  );

// Rola na hora até o capítulo ficar com o topo em `top`.
function putAt(chapter: HTMLElement, top: number) {
  const delta = chapter.getBoundingClientRect().top - top;
  if (Math.abs(delta) < 1) return;
  // O Lenis só remede a página com atraso: com o limite antigo ele pararia antes.
  window.__motion?.lenis?.resize();
  smoothScrollTo(Math.max(0, scrollY + delta), true);
}

type Place = { chapter: HTMLElement; top: number } | undefined;
let held: Place;

// O último capítulo à vista: com ele parado, o que está acima dele na tela também fica.
function placeNow(): Place {
  if (scrollY <= 0) return undefined;
  const chapter = chapters().findLast(
    (el) => el.getBoundingClientRect().top < innerHeight,
  );
  return chapter && { chapter, top: chapter.getBoundingClientRect().top };
}

// Anota o lugar; o próximo refresh do ScrollTrigger o devolve (keepReading). Chamar de novo
// antes disso não muda nada.
export function holdPlace() {
  held ??= placeNow();
}

function restorePlace() {
  if (!held) return;
  const { chapter, top } = held;
  held = undefined;
  // Se o capítulo encolheu (soltou), fica no fim dele em vez de passar para o seguinte.
  putAt(chapter, Math.max(top, innerHeight / 2 - chapter.offsetHeight));
}

// Chamar antes das seções presas; a função devolvida, depois do ScrollTrigger.refresh().
export function holdReading(): () => void {
  let saved: string | null = null;
  try {
    saved = sessionStorage.getItem(key());
    sessionStorage.removeItem(key());
  } catch {
    // Armazenamento bloqueado: fica o que está na tela.
  }
  const [entry] = performance.getEntriesByType(
    "navigation",
  ) as PerformanceNavigationTiming[];
  const anchor = pickAnchor({
    visible: visibleAnchor(),
    saved,
    navigation: entry?.type,
    moved: window.__moved === true,
    scrollY,
    count: chapters().length,
  });

  return () => {
    const target = anchor && chapters()[anchor.index];
    if (target) putAt(target, anchor.top);
  };
}

// Segura o lugar em cada remedida e o guarda ao sair da página. Devolve o desligamento.
export function keepReading(): () => void {
  const save = () => {
    const anchor = visibleAnchor();
    try {
      if (anchor) sessionStorage.setItem(key(), JSON.stringify(anchor));
    } catch {
      // Sem armazenamento, a volta usa o que o navegador restaurar.
    }
  };
  addEventListener("pagehide", save);
  // No resize o topo da página já encolheu ou cresceu: vale o lugar da última rolagem. Só no
  // toque a barra de endereço muda a altura sem o ScrollTrigger remedir, e aí nada é anotado.
  let last = placeNow();
  let width = innerWidth;
  const track = () => (last = placeNow());
  const onResize = () => {
    if (ScrollTrigger.isTouch !== 1 || innerWidth !== width) held ??= last;
    width = innerWidth;
  };
  const onRefresh = () => {
    restorePlace();
    track();
  };
  addEventListener("scroll", track, { passive: true });
  addEventListener("resize", onResize);
  ScrollTrigger.addEventListener("refreshInit", holdPlace);
  ScrollTrigger.addEventListener("refresh", onRefresh);
  return () => {
    removeEventListener("pagehide", save);
    removeEventListener("scroll", track);
    removeEventListener("resize", onResize);
    ScrollTrigger.removeEventListener("refreshInit", holdPlace);
    ScrollTrigger.removeEventListener("refresh", onRefresh);
    held = undefined;
  };
}
