// Entra em todas as páginas (poucos bytes) e decide se o movimento liga. GSAP e Lenis
// ficam em ./index e só baixam depois do load, com o navegador livre: o LCP não espera.
// Com movimento reduzido nada é baixado e a rolagem é a nativa.
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

function load() {
  if (reduced.matches) return;
  import("./index")
    .then(({ start }) => {
      // A preferência pode ter mudado durante o download, e duas cargas podem se cruzar.
      if (!reduced.matches && !window.__motion) start();
    })
    // Sem o chunk (rede, deploy no meio da visita) a página segue como está: nada dela
    // depende do movimento para ser lida.
    .catch(() => undefined);
}

function whenIdle() {
  if ("requestIdleCallback" in window) {
    requestIdleCallback(load, { timeout: 1500 });
  } else {
    setTimeout(load, 200);
  }
}

// Quem já mexeu fica onde está: o motor não o leva de volta ao lugar guardado.
for (const type of ["wheel", "touchstart", "keydown", "pointerdown"]) {
  addEventListener(type, () => (window.__moved = true), {
    once: true,
    passive: true,
  });
}

if (document.readyState === "complete") whenIdle();
else addEventListener("load", whenIdle, { once: true });

reduced.addEventListener("change", () => {
  if (reduced.matches) window.__motion?.destroy();
  else load();
});
