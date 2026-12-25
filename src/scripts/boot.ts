import { afterPaint } from "./afterPaint";

// Entra em todas as páginas (poucos bytes) e decide se a experiência liga. Rolagem suave,
// cursor e cena 3D só baixam depois da primeira pintura. Com movimento reduzido nada é
// baixado.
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

// `settled` libera as imagens de baixo (chapters.css).
afterPaint(() => document.documentElement.classList.add("settled"));
afterPaint(load);

reduced.addEventListener("change", () => {
  if (reduced.matches) {
    stop?.();
    stop = undefined;
  } else load();
});
