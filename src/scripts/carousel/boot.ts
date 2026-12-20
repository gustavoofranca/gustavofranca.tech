import { flatten, holdView } from "./flat";

// Entra na página (poucos bytes) e decide se o efeito curvo liga. O resto fica em
// ./index e só baixa quando a seção está perto da tela. Em qualquer falha (sem WebGL 2,
// download que não vem, shader que não compila, GPU que não volta) a seção recebe
// `data-carousel-flat`: a cena deixa de ficar presa e a lista de projetos segue valendo.
const section = document.querySelector<HTMLElement>("[data-carousel]");

if (section && section.dataset["count"] !== "1") boot(section);

function boot(section: HTMLElement) {
  // Sem a classe de contexto não há WebGL 2 de jeito nenhum: decide já, sem criar nada.
  if (typeof WebGL2RenderingContext === "undefined") {
    flatten(section);
    return;
  }
  // O teste de verdade (criar um contexto) custa alguns ms: espera o navegador ficar
  // livre, mas sempre bem antes de a seção chegar à tela.
  const probe = () => {
    if (!webgl2Works()) flatten(section);
  };
  if ("requestIdleCallback" in window) {
    requestIdleCallback(probe, { timeout: 600 });
  } else {
    setTimeout(probe, 200);
  }

  // Movimento reduzido ligado ou desligado com a página aberta: a faixa de rolagem some ou
  // volta, e o visitante continua vendo o mesmo lugar.
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener(
    "change",
    () => {
      const restore = holdView(section);
      requestAnimationFrame(() => requestAnimationFrame(restore));
    },
  );

  let stop: (() => void) | undefined;
  section.addEventListener("carousel:fail", () => {
    stop?.();
    stop = undefined;
    flatten(section);
  });

  // Uma tela de margem; seção que já ficou para cima (página recarregada lá embaixo)
  // também carrega, para o efeito estar pronto quando o visitante voltar.
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry) return;
      if (!entry.isIntersecting && entry.boundingClientRect.bottom >= 0) return;
      observer.disconnect();
      if (section.hasAttribute("data-carousel-flat")) return;
      import("./index")
        .then((module) => {
          if (section.hasAttribute("data-carousel-flat")) return;
          stop = module.start(section);
        })
        .catch(() => flatten(section));
    },
    { rootMargin: "100% 0px" },
  );
  observer.observe(section);
}

function webgl2Works(): boolean {
  try {
    const gl = document
      .createElement("canvas")
      .getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}
