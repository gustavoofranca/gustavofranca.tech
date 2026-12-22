import { pickAnchor, readingAnchor, type ReadingAnchor } from "@/lib/motion";
import { headerHeight } from "./anchors";
import { smoothScrollTo } from "./scroll";

// Mantém o capítulo em leitura quando as seções presas entram acima dele (recarregar,
// voltar, ou rolar antes do chunk chegar).

const key = () => `motion:lugar:${location.pathname}`;

const chapters = () => [
  ...document.querySelectorAll<HTMLElement>("[data-chapter]"),
];

const visibleAnchor = (): ReadingAnchor | null =>
  readingAnchor(
    chapters().map((el) => Math.round(el.getBoundingClientRect().top)),
    headerHeight() + 1,
  );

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
    if (!target) return;
    // O Lenis só remede a página com atraso: com o limite antigo ele pararia antes.
    window.__motion?.lenis?.resize();
    const delta = target.getBoundingClientRect().top - anchor.top;
    if (Math.abs(delta) >= 1)
      smoothScrollTo(Math.max(0, scrollY + delta), true);
  };
}

// Guarda o lugar ao sair da página. Devolve o desligamento.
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
  return () => removeEventListener("pagehide", save);
}
