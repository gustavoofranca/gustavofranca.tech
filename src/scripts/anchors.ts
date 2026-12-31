import type Lenis from "lenis";

// Âncoras da própria página com o Lenis: desliza até o alvo e leva o foco junto, como a
// navegação nativa por fragmento faz com o ponto de partida do Tab (WCAG 2.4.3).

const FOCUSABLE = "a[href], button, input, select, textarea, [tabindex]";

function targetOf(hash: string): HTMLElement | null {
  const id = hash.slice(1);
  if (!id) return null;
  try {
    return document.getElementById(decodeURIComponent(id));
  } catch {
    return document.getElementById(id);
  }
}

export function startAnchors(lenis: Lenis): () => void {
  function onClick(event: MouseEvent) {
    if (event.defaultPrevented || event.button !== 0) return;
    // Com modificador o visitante quer outra aba ou janela.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link || (link.target && link.target !== "_self")) return;
    const target = targetOf(link.hash);
    if (!target) return;
    event.preventDefault();
    if (link.hash !== location.hash) history.pushState(null, "", link.hash);
    // A altura da página pode ter mudado agora há pouco.
    lenis.resize();
    // A soma que a âncora nativa faz: scroll-padding da página e scroll-margin do alvo.
    const pad =
      parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) ||
      0;
    const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
    const top = target.getBoundingClientRect().top + scrollY - pad - margin;
    lenis.scrollTo(Math.max(0, top), { force: true, duration: 1.4 });
    if (!target.matches(FOCUSABLE)) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  }
  document.addEventListener("click", onClick);
  return () => document.removeEventListener("click", onClick);
}
