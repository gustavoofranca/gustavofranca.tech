// Rolagem da página pedida por código. Com o Lenis ligado ela precisa passar por ele: um
// window.scrollTo durante o deslize seria desfeito no quadro seguinte. Sem imports de
// propósito: entra em chunks com orçamento apertado (carrossel).
export function smoothScrollTo(top: number, instant = false): void {
  const lenis = window.__motion?.lenis;
  if (lenis) {
    lenis.scrollTo(top, { immediate: instant, force: true });
    return;
  }
  const still =
    instant || matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top, behavior: still ? "instant" : "smooth" });
}
