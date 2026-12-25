// Recolhe o cabeçalho na descida e o devolve na subida (global.css). Na primeira dobra ele
// nunca some.
const AWAY = "header-away";
// Rolagem mínima para mudar de ideia: tremor de dedo não faz o cabeçalho piscar.
const STEP = 6;

export function startHeader(): () => void {
  const root = document.documentElement;
  let last = scrollY;

  function onScroll() {
    const moved = scrollY - last;
    if (Math.abs(moved) < STEP) return;
    last = scrollY;
    root.classList.toggle(AWAY, moved > 0 && scrollY > innerHeight * 0.6);
  }

  addEventListener("scroll", onScroll, { passive: true });
  return () => {
    removeEventListener("scroll", onScroll);
    root.classList.remove(AWAY);
  };
}
