// Roda depois do load e de a abertura aparecer, com o navegador livre. Só o load não basta: ele
// pode vir antes da primeira pintura, e a imagem da abertura ainda decodifica depois dele. O
// que pesa (React, cena 3D, imagens de baixo) entraria na fila junto com ela.
export function afterPaint(run: () => void) {
  const idle = () => {
    if ("requestIdleCallback" in window) {
      requestIdleCallback(run, { timeout: 1200 });
    } else {
      setTimeout(run, 200);
    }
  };
  // A imagem da abertura, já na tela: dois quadros depois de decodificada.
  const opened = async () => {
    await document
      .querySelector<HTMLImageElement>('img[loading="eager"]')
      ?.decode()
      .catch(() => undefined);
    requestAnimationFrame(() => requestAnimationFrame(idle));
  };
  // buffered: entrega também a pintura que já aconteceu.
  const painted = () =>
    new PerformanceObserver((list, observer) => {
      if (!list.getEntriesByName("first-contentful-paint").length) return;
      observer.disconnect();
      void opened();
    }).observe({ type: "paint", buffered: true });
  if (document.readyState === "complete") painted();
  else addEventListener("load", painted, { once: true });
}
