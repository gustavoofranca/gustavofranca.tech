import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { chapterPalette, selectionColors, type Chapter } from "@/lib/motion";

// Cor por capítulo (home): a seção [data-chapter] que cruza a linha de 55% da janela pinta
// o body, e as seções ficam transparentes. data-chapter-now no <html> troca os tokens de
// cor na mesma hora (tokens.css), para o que sobra de outros capítulos na tela continuar
// legível. Chamar depois de criar as seções presas: o .pin-spacer é que se mede.
const VARS = ["--sel-bg", "--sel-fg", "--cursor-fill", "--cursor-ring"];

export function startChapters(): () => void {
  const sections = [
    ...document.querySelectorAll<HTMLElement>("[data-chapter]"),
  ];
  if (sections.length === 0) return () => undefined;

  const root = document.documentElement;
  const { body } = document;
  let current: Chapter | undefined;
  // Até o primeiro quadro a troca é seca: página aberta no meio não pisca do branco.
  let ready = false;

  function apply(chapter: Chapter) {
    if (chapter === current) return;
    current = chapter;
    const palette = chapterPalette(chapter);
    const selection = selectionColors(palette.fg);
    gsap.to(body, {
      backgroundColor: palette.bg,
      color: palette.fg,
      duration: ready ? 0.3 : 0,
      overwrite: true,
    });
    root.dataset["chapterNow"] = chapter;
    root.style.setProperty("--sel-bg", selection.bg);
    root.style.setProperty("--sel-fg", selection.fg);
    root.style.setProperty("--cursor-fill", palette.cursorFill);
    root.style.setProperty("--cursor-ring", palette.cursorRing);
  }

  for (const section of sections) {
    const chapter = section.dataset["chapter"] as Chapter;
    const parent = section.parentElement;
    ScrollTrigger.create({
      trigger: parent?.classList.contains("pin-spacer") ? parent : section,
      start: "top 55%",
      end: "bottom 55%",
      // Depois das seções presas, que mudam a altura da página.
      refreshPriority: -1,
      onToggle: (self) => {
        if (self.isActive) apply(chapter);
      },
    });
  }
  requestAnimationFrame(() => {
    ready = true;
  });

  // A altura muda sem a janela mudar (carrossel vira lista, imagem, fonte): o
  // ScrollTrigger só remede sozinho no resize da janela. `true` espera a rolagem parar.
  const main = document.querySelector("main");
  const resized = new ResizeObserver(() => ScrollTrigger.refresh(true));
  if (main) resized.observe(main);

  return () => {
    resized.disconnect();
    gsap.killTweensOf(body);
    body.style.removeProperty("background-color");
    body.style.removeProperty("color");
    delete root.dataset["chapterNow"];
    for (const name of VARS) root.style.removeProperty(name);
  };
}
