import { smoothScrollTo } from "./scroll";

// Âncoras da própria página com o Lenis: desliza até o alvo, desconta o cabeçalho quando
// ele fica preso no topo e leva o foco junto, como a navegação nativa por fragmento faz
// com o ponto de partida do Tab (WCAG 2.4.3).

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

// Altura que o cabeçalho cobre no topo da janela. Cabeçalho que rola junto com a página
// não cobre nada. A 404 tem dois, um deles escondido (altura 0).
export function headerHeight(): number {
  for (const header of document.querySelectorAll<HTMLElement>(
    "body > header",
  )) {
    const { position } = getComputedStyle(header);
    if (position !== "fixed" && position !== "sticky") continue;
    if (header.offsetHeight > 0) return header.offsetHeight;
  }
  return 0;
}

// Onde o alvo para, abaixo do topo da janela: como na âncora nativa, que soma o
// scroll-padding (o cabeçalho) ao scroll-margin do alvo.
function offsetOf(target: HTMLElement): number {
  return (
    headerHeight() + (parseFloat(getComputedStyle(target).scrollMarginTop) || 0)
  );
}

function goTo(target: HTMLElement, instant: boolean) {
  // A altura da página pode ter mudado agora há pouco, e o Lenis só a remede com atraso:
  // com o limite antigo ele pararia antes do alvo.
  window.__motion?.lenis?.resize();
  const top = target.getBoundingClientRect().top + scrollY - offsetOf(target);
  smoothScrollTo(Math.max(0, top), instant);
  if (!target.matches(FOCUSABLE)) target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
}

function onClick(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0) return;
  // Com modificador o visitante quer outra aba ou janela.
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (!(event.target instanceof Element)) return;
  const link = event.target.closest<HTMLAnchorElement>('a[href^="#"]');
  if (!link || (link.target && link.target !== "_self")) return;
  const target = targetOf(link.hash);
  if (!target) return;
  event.preventDefault();
  if (link.hash !== location.hash) history.pushState(null, "", link.hash);
  goTo(target, false);
}

// Página aberta já com #secao: o navegador já saltou e o motor só chega depois do load.
// Diz se o visitante ainda não saiu do lugar.
export function isAtInitialHash(): boolean {
  const target = targetOf(location.hash);
  if (!target) return false;
  return (
    scrollY === 0 ||
    Math.abs(target.getBoundingClientRect().top - offsetOf(target)) <= 2
  );
}

// Acerta a posição e leva o foco.
function settleInitialHash() {
  const target = targetOf(location.hash);
  if (!target) return;
  const active = document.activeElement;
  if (active !== document.body && active !== target) return;
  goTo(target, true);
}

// Devolve o desligamento: sem o motor, as âncoras voltam a ser nativas.
export function startAnchors(atHash: boolean): () => void {
  document.addEventListener("click", onClick);
  if (atHash) settleInitialHash();
  return () => document.removeEventListener("click", onClick);
}
