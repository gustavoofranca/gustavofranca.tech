import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { parseCount, shouldPin } from "@/lib/motion";
import { headerHeight } from "./anchors";
import { holdPlace } from "./reading";

// Efeitos dos capítulos da home: seções presas (Lumina, princípios, manifesto), contadores,
// faixas da stack e contato. Só transform e opacity, e nada parte de invisível. Cada alvo
// pode faltar (rascunho escondido, outra página). O que anima ao entrar só aplica o estado
// inicial na hora de tocar: fora da tela, o HTML fica como veio.
// Criar antes de startChapters(): é a altura com as seções presas que se mede.

const all = (selector: string) => [
  ...document.querySelectorAll<HTMLElement>(selector),
];
const one = (selector: string) =>
  document.querySelector<HTMLElement>(selector) ?? undefined;

// Quais seções presas cabem agora ([data-pin], medindo o filho: o GSAP trava o tamanho do
// elemento preso). No celular nenhuma prende.
function fitting(): Set<string> {
  const available = innerHeight - headerHeight();
  return new Set(
    all("[data-pin]")
      .filter((pin) => {
        const content = pin.firstElementChild as HTMLElement;
        return shouldPin(content.offsetHeight, available, innerWidth);
      })
      .map((pin) => pin.dataset["pin"]!),
  );
}

// O que ainda não acendeu precisa ser lido: 0,7 dá 3:1 de branco sobre rubi, o mínimo da
// letra grande (WCAG 1.4.3). Texto pequeno pede 4,5:1 e não esmaece.
const DIM_ON_ACCENT = 0.7;

// Prende o conteúdo no meio do espaço abaixo do cabeçalho por `screens` telas, com o
// avanço da rolagem comandando a linha do tempo. O respiro no fim segura o resultado.
function pinned(pin: HTMLElement, screens: number) {
  const timeline = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: pin,
      pin: true,
      scrub: true,
      start: () => {
        const header = headerHeight();
        const spare = innerHeight - header - pin.offsetHeight;
        return `top ${header + spare / 2}px`;
      },
      end: `+=${screens * 100}%`,
      invalidateOnRefresh: true,
    },
  });
  return (add: (t: gsap.core.Timeline) => void) => {
    add(timeline);
    timeline.to({}, { duration: timeline.duration() * 0.25 });
  };
}

// Toca uma vez quando o elemento entra. O estado inicial vale desde a borda da janela, para
// ele não aparecer pronto e apagar. Quem já está à vista fica como está.
function onEnter(el: Element, tween: () => gsap.core.Tween) {
  if (el.getBoundingClientRect().top <= innerHeight) return;
  const paused = tween().pause();
  const at = (start: string, run: () => void) =>
    ScrollTrigger.create({ trigger: el, start, once: true, onEnter: run });
  // Tempo quase zero: em zero o GSAP não desenha um tween que nunca tocou.
  at("top bottom", () => paused.totalTime(0.001));
  at("top 90%", () => paused.play());
}

function build(fits: Set<string>) {
  const restore: (() => void)[] = [];

  // O texto final é o do HTML; o leitor de tela lê o aria-label, que já vem com ele.
  for (const el of all("#numeros [data-count]")) {
    const text = el.dataset["count"]!;
    const count = parseCount(text);
    if (!count) continue;
    restore.push(() => (el.textContent = text));
    onEnter(el, () => {
      const current = { value: 0 };
      return gsap.to(current, {
        value: count.value,
        duration: 1.2,
        ease: "power3.out",
        paused: true,
        onUpdate: () => {
          el.textContent = count.format(current.value);
        },
        onComplete: () => {
          el.textContent = text;
        },
      });
    });
  }

  const lumina = one('[data-pin="lumina"]');
  const scene = lumina?.querySelector<HTMLElement>(".layers-scene");
  if (lumina && scene && fits.has("lumina")) {
    // As camadas passam do view() do CSS para a variável --open (projectLayers.css).
    scene.classList.add("layers-scrubbed");
    restore.push(() => scene.classList.remove("layers-scrubbed"));
    pinned(
      lumina,
      0.8,
    )((t) => t.fromTo(scene, { "--open": 0 }, { "--open": 1 }));
  }

  const principles = one('[data-pin="principles"]');
  if (principles && fits.has("principles")) {
    pinned(
      principles,
      1.5,
    )((t) =>
      principles.querySelectorAll("li").forEach((item, index) => {
        t.fromTo(
          item.querySelectorAll(":not(p)"),
          { opacity: DIM_ON_ACCENT },
          { opacity: 1 },
          index,
        );
      }),
    );
  }

  const manifesto = one('[data-pin="manifesto"]');
  if (manifesto && fits.has("manifesto")) {
    const phrase = manifesto.firstElementChild!;
    // Desliga a luz por palavra do CSS (Manifesto.astro): aqui a própria palavra acende.
    phrase.classList.add("manifesto-scrubbed");
    restore.push(() => phrase.classList.remove("manifesto-scrubbed"));
    pinned(
      manifesto,
      1,
    )((t) =>
      t.fromTo(
        phrase.querySelectorAll(".manifesto-word"),
        { opacity: DIM_ON_ACCENT },
        { opacity: 1, stagger: 0.5 },
      ),
    );
  }

  // Faixas em sentidos opostos.
  all("[data-strip]").forEach((strip, index) => {
    const [from, to] = index % 2 === 0 ? [0, -25] : [-25, 0];
    gsap.fromTo(
      strip,
      { xPercent: from },
      {
        xPercent: to,
        ease: "none",
        scrollTrigger: { trigger: strip.parentElement, scrub: true },
      },
    );
  });

  const title = one("#contact-title");
  if (title) {
    onEnter(title, () =>
      gsap.from(title, {
        y: 40,
        opacity: 0.15,
        duration: 0.6,
        ease: "power3.out",
        paused: true,
        immediateRender: false,
      }),
    );
  }
  const giant = one("[data-giant]");
  if (giant) {
    gsap.fromTo(
      giant,
      { xPercent: 30 },
      {
        xPercent: 0,
        ease: "none",
        scrollTrigger: {
          trigger: giant.parentElement,
          start: "top bottom",
          end: "bottom bottom",
          scrub: true,
        },
      },
    );
  }

  return () => restore.forEach((undo) => undo());
}

export function startEffects(): () => void {
  let fits = fitting();
  let context = gsap.context(() => build(fits));
  let frame = 0;

  // A cada remedida (resize, refresh, altura do main): se mudou o que cabe, refaz tudo.
  function check() {
    if (frame || [...fitting()].join() === [...fits].join()) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      holdPlace();
      context.revert();
      fits = fitting();
      context = gsap.context(() => build(fits));
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
      window.__motion?.lenis?.resize();
    });
  }
  ScrollTrigger.addEventListener("refresh", check);

  return () => {
    ScrollTrigger.removeEventListener("refresh", check);
    cancelAnimationFrame(frame);
    // Solta as seções, mata os tweens e limpa os estilos inline.
    context.revert();
  };
}
