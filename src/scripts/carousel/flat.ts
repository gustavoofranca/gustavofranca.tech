// Tira a cena presa da seção e deixa a lista de projetos valendo. Tirar a faixa de
// rolagem encurta a página: se o visitante já passou dela, a página seria puxada para
// cima; aqui o que ele está vendo fica onde estava. Se ele estava dentro da cena, a
// seção sobe ao topo da tela, já como lista.
export function flatten(section: HTMLElement) {
  if (section.hasAttribute("data-carousel-flat")) return;
  const after = document.getElementById("depois-dos-projetos");
  const before = after?.getBoundingClientRect().top ?? 0;
  const sectionTop = section.getBoundingClientRect().top;
  const sectionBottom = section.getBoundingClientRect().bottom;

  section.removeAttribute("data-carousel-state");
  section.setAttribute("data-carousel-flat", "");
  if (!after || sectionTop >= 0) return;

  if (sectionBottom <= 0) {
    // Passou da seção: compensa o quanto o que vem depois subiu.
    const moved = after.getBoundingClientRect().top - before;
    if (moved !== 0) scrollBy({ top: moved, behavior: "instant" });
  } else {
    // Estava dentro da faixa: mostra o começo da lista.
    scrollBy({ top: section.getBoundingClientRect().top, behavior: "instant" });
  }
}
