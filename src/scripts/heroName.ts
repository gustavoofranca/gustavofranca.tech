import { HERO_NAME, HERO_X0, letterWidths } from "@/lib/heroName";

// O bloco rubi segue o mouse e as letras sob ele alargam (src/styles/heroName.css tem a
// posição inicial e as larguras iniciais, que valem sem este script). Só com mouse de
// verdade e sem movimento reduzido; no toque e com movimento reduzido nada aqui liga.
// Os valores vão pelo CSSOM (setProperty), que a CSP libera; style="" não.
// Uma leitura de tamanho por mudança de tamanho (ResizeObserver) e uma escrita por quadro.
const hero = document.querySelector<HTMLElement>("[data-testid=hero]");
const block = hero?.querySelector<HTMLElement>("[data-hero-block]");
const fine = matchMedia("(hover: hover) and (pointer: fine)");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

// Dentro destas bordas o bloco sempre cabe inteiro (a largura dele é 25% ou mais).
const MIN = 0.125;
const MAX = 0.875;
const clamp = (x: number, min: number, max: number) =>
  Math.min(max, Math.max(min, x));

if (hero && block && fine.matches && !reduced.matches) {
  const count = HERO_NAME.length;
  let heroWidth = hero.clientWidth;
  let blockWidth = block.offsetWidth;
  let current = HERO_X0;
  let target = HERO_X0;
  let frame = 0;
  let visible = true;

  const paint = () => {
    letterWidths(count, current).forEach((width, i) => {
      hero.style.setProperty(`--w${i}`, `${width.toFixed(2)}%`);
    });
    const left = clamp(
      current * heroWidth - blockWidth / 2,
      0,
      heroWidth - blockWidth,
    );
    block.style.setProperty("--x", `${left.toFixed(1)}px`);
  };

  const tick = () => {
    frame = 0;
    if (!visible || reduced.matches) return;
    current += (target - current) * 0.11;
    if (Math.abs(target - current) < 0.0004) current = target;
    paint();
    if (current !== target) frame = requestAnimationFrame(tick);
  };

  const wake = () => {
    if (!frame && visible && current !== target) {
      frame = requestAnimationFrame(tick);
    }
  };

  hero.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || reduced.matches) return;
    target = clamp(event.clientX / heroWidth, MIN, MAX);
    wake();
  });

  // Topo fora da tela: a animação para e retoma ao voltar.
  new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? true;
    if (visible) wake();
  }).observe(hero);

  new ResizeObserver(() => {
    heroWidth = hero.clientWidth;
    blockWidth = block.offsetWidth;
    if (current !== HERO_X0 || target !== HERO_X0) paint();
  }).observe(hero);
}
