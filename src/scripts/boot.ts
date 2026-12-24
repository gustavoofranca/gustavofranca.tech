// Entra em todas as páginas (poucos bytes) e decide se a experiência liga. Rolagem suave,
// cursor e cena 3D só baixam depois do load, com o navegador livre: a primeira pintura não
// espera por eles. Com movimento reduzido nada é baixado.
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let stop: (() => void) | undefined;
let loading = false;

function load() {
  if (reduced.matches || stop || loading) return;
  loading = true;
  import("./experience")
    .then(({ start }) => {
      // A preferência pode ter mudado durante o download.
      if (!reduced.matches) stop = start();
    })
    // Sem o arquivo (rede, deploy no meio da visita) a página segue como está: nada dela
    // depende disto para ser lida. A história, que só anda com o script, vira lista.
    .catch(() => document.documentElement.classList.add("no-story"))
    .finally(() => (loading = false));
}

function whenIdle() {
  if ("requestIdleCallback" in window) {
    requestIdleCallback(load, { timeout: 1200 });
  } else {
    setTimeout(load, 200);
  }
}

if (document.readyState === "complete") whenIdle();
else addEventListener("load", whenIdle, { once: true });

reduced.addEventListener("change", () => {
  if (reduced.matches) {
    stop?.();
    stop = undefined;
  } else load();
});

// Sem import nem export no topo, o TypeScript trataria o arquivo como script global.
export {};
