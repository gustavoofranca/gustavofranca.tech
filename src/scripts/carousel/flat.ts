import { smoothScrollTo } from "@/scripts/motion/scroll";

// Mudar o layout da seção (tirar a cena presa, ligar o movimento reduzido) encurta ou
// alonga a página. `holdView` anota onde o visitante está e devolve a função que, depois
// da mudança, o põe no mesmo lugar: quem já passou da seção continua vendo o mesmo
// trecho; quem estava dentro da cena vê o começo da seção.
export function holdView(section: HTMLElement): () => void {
  const after = document.getElementById("depois-dos-projetos");
  const before = after?.getBoundingClientRect().top ?? 0;
  const { top, bottom } = section.getBoundingClientRect();
  // O cabeçalho preso cobre o topo da janela.
  const edge =
    parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) ||
    0;
  return () => {
    if (!after || top >= edge) return;
    if (bottom <= edge) {
      const moved = after.getBoundingClientRect().top - before;
      if (moved !== 0) smoothScrollTo(scrollY + moved, true);
    } else {
      smoothScrollTo(
        scrollY + section.getBoundingClientRect().top - edge,
        true,
      );
    }
  };
}

// Tira a cena presa da seção e deixa a lista de projetos valendo.
export function flatten(section: HTMLElement) {
  if (section.hasAttribute("data-carousel-flat")) return;
  const restore = holdView(section);
  section.removeAttribute("data-carousel-state");
  section.setAttribute("data-carousel-flat", "");
  // A página encurtou: o movimento remede limite e gatilhos antes de acertar o lugar.
  window.__motion?.refresh();
  restore();
}
