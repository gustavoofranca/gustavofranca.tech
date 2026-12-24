// Roda depois do load e da primeira pintura, com o navegador livre. Só o load não basta: ele
// pode vir antes de a página aparecer, e aí o que pesa (React, cena 3D) atrasa a pintura.
export function afterPaint(run: () => void) {
  const idle = () => {
    if ("requestIdleCallback" in window) {
      requestIdleCallback(run, { timeout: 1200 });
    } else {
      setTimeout(run, 200);
    }
  };
  // buffered: entrega também a pintura que já aconteceu.
  const painted = () =>
    new PerformanceObserver((list, observer) => {
      if (!list.getEntriesByName("first-contentful-paint").length) return;
      observer.disconnect();
      idle();
    }).observe({ type: "paint", buffered: true });
  if (document.readyState === "complete") painted();
  else addEventListener("load", painted, { once: true });
}
