import {
  positionToScroll,
  scrollToPosition,
  targetIndex,
  visibleIndexes,
  wrapIndex,
} from "@/lib/carousel";
import { smoothScrollTo } from "@/scripts/motion/scroll";
import { drawCover } from "./cover";
import { CARD_GAP, createStage, type Stage } from "./gl";
import { adaptQuality, QUALITY_WINDOW } from "./quality";

// Liga a cena curva por cima da lista de projetos (ProjectCarousel.astro). O texto, os
// links e a imagem de cada projeto continuam sendo o `li` real: só o atual aparece, os
// outros ficam `inert`; o canvas é só pintura. A rolagem da página (cena presa por CSS)
// gira o carrossel; botões, setas, arrasto e clique levam a rolagem ao ponto do projeto.
// Nunca escutamos `wheel` nem chamamos `preventDefault` na rolagem.

const clamp = (x: number, min = 0, max = 1) => Math.min(max, Math.max(min, x));

function pick<T extends Element>(root: ParentNode, selector: string): T {
  const found = root.querySelector<T>(selector);
  if (!found) throw new Error(`carrossel: falta ${selector}`);
  return found;
}

// Espera a imagem do `li` baixar. Recusa se o download falhou.
function imageReady(image: HTMLImageElement): Promise<void> {
  image.loading = "eager";
  if (image.complete) {
    return image.naturalWidth > 0 ? Promise.resolve() : Promise.reject();
  }
  return new Promise((resolve, reject) => {
    image.addEventListener("load", () => resolve(), { once: true });
    image.addEventListener("error", () => reject(new Error("capa")), {
      once: true,
    });
  });
}

export function start(section: HTMLElement): () => void {
  const pin = pick<HTMLElement>(section, "[data-carousel-pin]");
  const list = pick<HTMLElement>(section, "[data-carousel-list]");
  const canvas = pick<HTMLCanvasElement>(section, "[data-carousel-canvas]");
  const track = pick<HTMLElement>(section, "[data-carousel-track]");
  const live = pick<HTMLElement>(section, "[data-carousel-live]");
  const controls = section.querySelector<HTMLElement>(
    "[data-carousel-controls]",
  );
  const counter = section.querySelector<HTMLElement>("[data-carousel-counter]");
  const bar = section.querySelector<HTMLElement>("[data-carousel-bar]");
  const items = [...list.querySelectorAll<HTMLElement>("[data-carousel-item]")];
  const count = items.length;
  if (count < 2) throw new Error("carrossel: menos de dois projetos");

  let stage: Stage | null = createStage(canvas);
  if (!stage) throw new Error("carrossel: sem WebGL 2");

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const abort = new AbortController();
  const { signal } = abort;
  const accent =
    getComputedStyle(document.documentElement)
      .getPropertyValue("--accent")
      .trim() || "red";

  // Medidas (px) e estado da cena.
  let width = 0;
  let height = 0;
  let cardWidth = 0;
  let cardHeight = 0;
  let step = 0;
  let pinned = false;
  let current = -1;
  let pos = 0;
  let goal = 0;
  let vel = 0;
  let enter = 1;
  let held = false;
  let seen = true;
  let active = false;
  let frame = 0;
  let last = 0;
  // Rolagem que nós mesmos pedimos (botão, tecla, arrasto): até chegar, a rolagem não
  // reescreve o alvo, para o projeto não piscar no caminho.
  let autoY = 0;
  let autoUntil = 0;
  // Projeto a manter enquanto a janela muda de tamanho (a distância por passo muda).
  let keep: number | null = null;
  let lostTimer = 0;
  // Escala da resolução do canvas: cai quando a mediana dos quadros demora (placa fraca) e
  // não volta, para não oscilar. Os primeiros quadros depois de acordar ou de subir uma
  // textura não contam.
  let quality = 1;
  let skipFrames = 0;
  const recent: number[] = [];
  let lastWidth = innerWidth;

  const sources: (TexImageSource | undefined)[] = [];
  const covers = new Map<number, Promise<void>>();
  let cardTop = 0;

  // --- texturas ------------------------------------------------------------------

  let fonts: Promise<unknown> | undefined;
  const loadFonts = () =>
    (fonts ??= Promise.all([
      document.fonts.load('800 100px "Archivo Variable"'),
      document.fonts.load('500 40px "Archivo Variable"'),
    ]).catch(() => undefined));

  // Sobe a textura; textura recusada (tamanho, contexto) não vira promessa rejeitada.
  function upload(index: number, source: TexImageSource) {
    try {
      stage?.setTexture(index, source);
      skipFrames = 3;
      return true;
    } catch {
      return false;
    }
  }

  async function loadCover(index: number) {
    const item = items[index];
    if (!item) return;
    const image = item.querySelector("img");
    let source: TexImageSource | null = null;
    if (image && !item.hasAttribute("data-art")) {
      try {
        await imageReady(image);
        source = image;
      } catch {
        source = null;
      }
    }
    if (signal.aborted) return;
    if (!source || !upload(index, source)) {
      await loadFonts();
      if (signal.aborted) return;
      source = drawCover(
        item.dataset["title"] ?? "",
        item.dataset["tech"] ?? "",
        accent,
      );
      upload(index, source);
    }
    sources[index] = source;
    wake();
  }

  function ensure(index: number): Promise<void> {
    let cover = covers.get(index);
    if (!cover) {
      cover = loadCover(index);
      covers.set(index, cover);
    }
    return cover;
  }

  // --- medidas -------------------------------------------------------------------

  function measure() {
    width = pin.clientWidth;
    height = pin.clientHeight;
    const mobile = width < 760;
    const info = mobile ? 330 : 250;
    // Tela baixa (notebook com a barra do navegador): título e folgas menores dão altura
    // à capa. O CSS reduz o título na mesma faixa.
    const low = !mobile && height < 730;
    const top = mobile
      ? 108
      : low
        ? height * 0.115
        : Math.min(104, height * 0.14);
    cardWidth = mobile
      ? Math.min(width * 0.82, (height - top - info) * 1.6)
      : Math.min(
          width * 0.54,
          (height - top - info - (low ? 12 : 24)) * 1.6,
          1180,
        );
    cardWidth = Math.max(cardWidth, 160);
    cardHeight = cardWidth / 1.6;
    cardTop =
      top +
      Math.max(0, (height - top - info - cardHeight) * (mobile ? 0.35 : 0.4));
    section.style.setProperty("--cw", `${cardWidth.toFixed(1)}px`);
    section.style.setProperty("--ch", `${cardHeight.toFixed(1)}px`);
    section.style.setProperty("--ct", `${cardTop.toFixed(1)}px`);
    pinned = getComputedStyle(track).display !== "none";
    const span = track.firstElementChild;
    step = pinned && span ? span.getBoundingClientRect().height : 0;
    stage?.resize({
      width,
      height,
      cardWidth,
      cardTop,
      dpr: Math.min(devicePixelRatio || 1, 2) * quality,
    });
  }

  // --- projeto atual -------------------------------------------------------------

  function setCurrent(index: number, say: boolean) {
    if (index === current && !say) return;
    const hadFocus = items[current]?.contains(document.activeElement);
    current = index;
    items.forEach((item, i) => {
      item.toggleAttribute("data-current", i === index);
      item.toggleAttribute("inert", i !== index);
    });
    const label = (section.dataset["counter"] ?? "{n} / {total}")
      .replace("{n}", String(index + 1))
      .replace("{total}", String(count));
    if (counter) counter.textContent = label;
    bar?.style.setProperty("transform", `scaleX(${(index + 1) / count})`);
    if (say) {
      live.textContent = `${items[index]?.dataset["title"] ?? ""}, ${label}`;
    }
    // O foco estava num link do projeto que saiu: volta para a lista, sem rolar.
    if (hadFocus) list.focus({ preventScroll: true });
    visibleIndexes(index, count).forEach((i) => void ensure(i));
  }

  // --- rolagem -------------------------------------------------------------------

  // Distância até o ponto em que a cena prende: o `top` do sticky (abaixo do cabeçalho).
  function railTop() {
    const stick = parseFloat(getComputedStyle(pin).top) || 0;
    return section.getBoundingClientRect().top - stick;
  }

  function syncFromScroll() {
    const top = railTop();
    if (!pinned) {
      enter = 1;
      return;
    }
    const x = clamp((innerHeight - top - height * 0.25) / (height * 0.7));
    enter = x * x * (3 - 2 * x);
    goal = scrollToPosition(-top, step, count);
    setCurrent(wrapIndex(Math.round(goal), count), false);
  }

  function onScroll() {
    if (held || keep !== null) return;
    if (autoUntil > performance.now() && Math.abs(scrollY - autoY) > 2) {
      // Ainda a caminho do ponto pedido: só atualiza a entrada.
      const x = clamp(
        (innerHeight - railTop() - height * 0.25) / (height * 0.7),
      );
      enter = pinned ? x * x * (3 - 2 * x) : 1;
      wake();
      return;
    }
    autoUntil = 0;
    syncFromScroll();
    wake();
  }

  // Vai para o projeto (pode passar das pontas: dá a volta) e leva a rolagem junto.
  function to(raw: number) {
    const target =
      count >= 3 ? wrapIndex(raw, count) : clamp(raw, 0, count - 1);
    pos -= raw - target;
    goal = target;
    held = false;
    list.classList.remove("is-dragging");
    setCurrent(target, true);
    if (reduced.matches) {
      pos = target;
      vel = 0;
    }
    if (pinned) {
      const top = railTop();
      const inside = top <= 1 && top >= -(section.offsetHeight - height) - 1;
      autoY = scrollY + top + positionToScroll(target, step);
      autoUntil = performance.now() + 1500;
      smoothScrollTo(autoY, inside);
    }
    wake();
  }

  const go = (delta: number) => {
    const target = targetIndex(current, delta, count);
    to(count >= 3 ? current + delta : target);
  };

  // --- quadros -------------------------------------------------------------------

  function wake() {
    if (frame || !seen || !active) return;
    last = performance.now();
    skipFrames = 3;
    recent.length = 0;
    frame = requestAnimationFrame(tick);
  }

  function render() {
    stage?.draw({ position: pos, velocity: vel, enter, count });
  }

  function tick(now: number) {
    // Mola 120 / 20; passo máximo de 32 ms para um quadro lento não explodir a conta.
    const elapsed = now - last;
    const dt = Math.min(0.032, elapsed / 1000);
    last = now;
    if (elapsed < 500) {
      if (skipFrames > 0) {
        skipFrames--;
      } else if (recent.push(elapsed) === QUALITY_WINDOW) {
        const next = adaptQuality(quality, recent);
        recent.length = 0;
        if (next !== quality) {
          quality = next;
          measure();
        }
      }
    }
    if (reduced.matches) {
      pos = goal;
      vel = 0;
    } else if (held) {
      vel *= 0.9;
    } else {
      vel += ((goal - pos) * 120 - vel * 20) * dt;
      pos += vel * dt;
    }
    const still =
      !held && Math.abs(goal - pos) < 0.0005 && Math.abs(vel) < 0.004;
    if (still) {
      pos = goal;
      vel = 0;
    }
    render();
    frame = still || !seen ? 0 : requestAnimationFrame(tick);
  }

  // --- entrada: arrasto, clique, teclado, botões ---------------------------------

  let downX = 0;
  let startPos = 0;
  let moved = 0;
  let lastT = 0;
  let lastX = 0;
  let dragVel = 0;

  list.addEventListener(
    "pointerdown",
    (event) => {
      if (event.button !== 0 || !event.isPrimary) return;
      if ((event.target as Element).closest("a, button, .work-info")) return;
      held = true;
      moved = 0;
      downX = lastX = event.clientX;
      startPos = pos;
      lastT = event.timeStamp;
      dragVel = 0;
      wake();
    },
    { signal },
  );

  window.addEventListener(
    "pointermove",
    (event) => {
      if (!held) return;
      const d = event.clientX - downX;
      moved = Math.max(moved, Math.abs(d));
      if (moved > 4 && !list.classList.contains("is-dragging")) {
        list.classList.add("is-dragging");
        list.setPointerCapture(event.pointerId);
      }
      pos = startPos - d / (cardWidth * (1 + CARD_GAP));
      const dtMs = Math.max(1, event.timeStamp - lastT);
      dragVel =
        dragVel * 0.6 +
        0.4 * (-(event.clientX - lastX) / cardWidth / (dtMs / 1000));
      vel = dragVel;
      lastX = event.clientX;
      lastT = event.timeStamp;
      wake();
    },
    { signal },
  );

  function release(event: PointerEvent | null, cancelled: boolean) {
    if (!held) return;
    held = false;
    list.classList.remove("is-dragging");
    if (cancelled || !event) {
      pos = startPos;
      syncFromScroll();
      wake();
      return;
    }
    if (moved <= 4) {
      vel = 0;
      const rect = list.getBoundingClientRect();
      const offset = event.clientX - rect.left - width / 2;
      const y = event.clientY - rect.top;
      if (Math.abs(offset) > cardWidth / 2) {
        go(offset > 0 ? 1 : -1);
      } else if (y >= cardTop && y <= cardTop + cardHeight) {
        items[current]
          ?.querySelector<HTMLElement>(".work-button-main")
          ?.click();
      } else {
        syncFromScroll();
        wake();
      }
      return;
    }
    const base = Math.round(startPos);
    to(
      clamp(
        Math.round(pos + clamp(dragVel * 0.22, -0.9, 0.9)),
        base - 2,
        base + 2,
      ),
    );
  }
  window.addEventListener("pointerup", (event) => release(event, false), {
    signal,
  });
  window.addEventListener("pointercancel", (event) => release(event, true), {
    signal,
  });
  // Perdeu o ponteiro ou a janela: solta o arrasto em vez de ficar preso.
  list.addEventListener("lostpointercapture", () => release(null, true), {
    signal,
  });
  window.addEventListener("blur", () => release(null, true), { signal });
  // Entrada do usuário assume a rolagem: acaba a janela da rolagem automática. Passivo e
  // em captura (antes do keydown da lista, que pode pedir uma nova).
  for (const type of ["wheel", "touchstart", "keydown"] as const) {
    window.addEventListener(
      type,
      () => {
        autoUntil = 0;
      },
      { passive: true, capture: true, signal },
    );
  }

  list.addEventListener(
    "keydown",
    (event) => {
      const delta = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!delta || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      go(delta);
    },
    { signal },
  );

  controls
    ?.querySelectorAll<HTMLButtonElement>("button[data-dir]")
    .forEach((button) => {
      button.addEventListener(
        "click",
        () => go(Number(button.dataset["dir"])),
        { signal },
      );
    });

  // --- janela, visibilidade, GPU -------------------------------------------------

  // A distância por passo depende da altura da janela: ao mudar de tamanho, a rolagem é
  // refeita para o mesmo projeto continuar no centro.
  function settleResize() {
    if (!active) return;
    const index = keep;
    keep = null;
    measure();
    // Altura nova: o movimento remede o limite da rolagem antes de ela ser pedida.
    window.__motion?.refresh();
    if (index === null) {
      // Só a altura mudou (barra de endereço que recolhe): medidas e canvas novos, e a
      // rolagem do visitante fica como está.
      render();
      wake();
      return;
    }
    if (pinned && railTop() <= 1) {
      autoY = scrollY + railTop() + positionToScroll(index, step);
      autoUntil = performance.now() + 500;
      smoothScrollTo(autoY, true);
      goal = index;
    }
    syncFromScroll();
    pos = goal;
    vel = 0;
    render();
    wake();
  }
  window.addEventListener(
    "resize",
    () => {
      if (!active) return;
      // Só uma largura nova (girar o celular) refaz a rolagem; mudar a altura não.
      if (innerWidth !== lastWidth) keep ??= current;
      lastWidth = innerWidth;
      requestAnimationFrame(() => requestAnimationFrame(settleResize));
    },
    { signal },
  );
  window.addEventListener("scroll", onScroll, { passive: true, signal });
  // A faixa de rolagem aparece ou some com o movimento reduzido; boot.ts cuida de manter
  // o lugar da página (holdView) e aqui as medidas são refeitas depois do novo layout.
  reduced.addEventListener(
    "change",
    () => {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (!active) return;
          measure();
          syncFromScroll();
          pos = goal;
          render();
          wake();
        }),
      );
    },
    { signal },
  );

  const visibility = new IntersectionObserver(
    ([entry]) => {
      seen = entry?.isIntersecting ?? true;
      if (seen) wake();
    },
    { rootMargin: "100px" },
  );
  visibility.observe(pin);

  const fail = () =>
    section.dispatchEvent(new CustomEvent("carousel:fail", { bubbles: false }));

  canvas.addEventListener(
    "webglcontextlost",
    (event) => {
      event.preventDefault();
      cancelAnimationFrame(frame);
      frame = 0;
      // Sem a placa de volta em 2 s, a lista assume.
      lostTimer = window.setTimeout(fail, 2000);
    },
    { signal },
  );
  canvas.addEventListener(
    "webglcontextrestored",
    () => {
      clearTimeout(lostTimer);
      stage?.destroy();
      stage = createStage(canvas);
      if (!stage) {
        fail();
        return;
      }
      measure();
      sources.forEach((source, index) => {
        if (source) upload(index, source);
      });
      render();
      wake();
    },
    { signal },
  );

  // --- liga ----------------------------------------------------------------------

  // Só vira cena depois que a capa do projeto inicial existe: até lá a lista (que já tem
  // a imagem real) continua na tela.
  pinned = getComputedStyle(track).display !== "none";
  const firstStep =
    track.firstElementChild?.getBoundingClientRect().height ?? 0;
  const first = pinned
    ? wrapIndex(
        Math.round(scrollToPosition(-railTop(), firstStep, count)),
        count,
      )
    : 0;
  void ensure(first).then(() => {
    if (signal.aborted) return;
    active = true;
    section.setAttribute("data-carousel-state", "on");
    canvas.hidden = false;
    if (controls) controls.hidden = false;
    measure();
    setCurrent(first, false);
    syncFromScroll();
    if (!pinned) goal = first;
    pos = goal;
    render();
    wake();
  });

  return () => {
    abort.abort();
    visibility.disconnect();
    cancelAnimationFrame(frame);
    clearTimeout(lostTimer);
    active = false;
    stage?.destroy();
    stage = null;
    section.removeAttribute("data-carousel-state");
    canvas.hidden = true;
    if (controls) controls.hidden = true;
    items.forEach((item) => {
      item.removeAttribute("data-current");
      item.removeAttribute("inert");
    });
    for (const name of ["--cw", "--ch", "--ct"]) {
      section.style.removeProperty(name);
    }
  };
}
