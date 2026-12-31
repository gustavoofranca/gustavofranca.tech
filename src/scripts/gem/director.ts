import { act, setCast } from "./act";
import { OUTLINE } from "./cut";
import type { Cast } from "./figure/cast";
import { clamp, follow, mix, turned } from "./math";
import { Pace, STEPS, isModest } from "./pace";
import { PageView } from "./page";
import { createGem, type Backdrop, type GemFrame, type Rgb } from "./renderer";
import { flights, glide, NEAR, NEAR_SMALL, route } from "./route";
import { stoneAt } from "./stone";

// Leva o rubi pela página: o HTML marca onde ele para ([data-gem]) e, entre uma parada e a
// outra, a rolagem o carrega. O ponteiro é a luz principal; arrastar gira; clicar acende.

// Pose e luz do primeiro quadro: iguais às da imagem parada (scripts/gem/stills.mjs), para
// uma dar lugar à outra sem pulo.
export const REST_LIGHT: Rgb = [-1.1, 1.25, 1.9];

// Sem ninguém mexer por este tempo (ms) a pedra vai parando até dormir: nada se mexe
// sozinho por mais de 5 s (WCAG 2.2.2) e a bateria agradece.
const REST_AFTER = 2800;
const IDLE_SWAY = 0.09;
const REST_SAMPLES = 24;
// Com que pressa a pedra persegue a rolagem de uma parada à outra (por segundo).
const GLIDE = 4;
// A sombra onde há texto pequeno embaixo.
const SOFT = 0.3;

interface Stop {
  element: HTMLElement;
  turn: readonly [number, number, number];
  // A pedra não vem voando da parada anterior: some lá e aparece aqui.
  apart: boolean;
  // Força da sombra dela na página.
  shade: number;
}

const luminance = ([r, g, b]: Rgb) => 0.21 * r + 0.72 * g + 0.07 * b;

export async function startGem(
  onLost: () => void,
  progress: (part: number) => void,
): Promise<(() => void) | null> {
  const stops: Stop[] = [
    ...document.querySelectorAll<HTMLElement>("[data-gem]"),
  ].map((element) => {
    const [x = 0, y = 0, z = 0] = (element.dataset["gem"] ?? "")
      .split(" ")
      .map(Number);
    return {
      element,
      turn: [x, y, z],
      apart: element.dataset["gemApart"] !== undefined,
      shade: element.dataset["gemSoft"] === undefined ? 1 : SOFT,
    };
  });
  const main = document.querySelector("main");
  if (stops.length === 0 || !main) return null;
  const apart = stops.map((stop) => stop.apart);

  const canvas = document.createElement("canvas");
  canvas.className = "gem-canvas";
  canvas.setAttribute("aria-hidden", "true");
  main.append(canvas);
  const small = matchMedia("(max-width: 899px)").matches;
  const gem = await createGem(canvas, {
    outline: OUTLINE,
    bounces: small ? 5 : 6,
    photons: small ? 60_000 : 200_000,
    progress,
  });
  if (!gem) {
    canvas.remove();
    return null;
  }

  const page = new PageView();
  const size = { width: 1, height: 1 };
  const pace = new Pace(isModest(gem.card));
  const ratio = () => Math.min(devicePixelRatio, STEPS[pace.step]!);
  let stale = true;
  // Há alguma coisa desenhada no canvas.
  let painted = false;
  let warm = false;

  const pointer = { x: 0, y: 0, known: false };
  const light = { x: REST_LIGHT[0], y: REST_LIGHT[1], z: REST_LIGHT[2] };
  const spin = { x: 0, y: 0, vx: 0, vy: 0 };
  let drag: { id: number; x: number; y: number; moved: number } | null = null;
  let flash = 0;
  // Onde a pedra está no caminho das paradas; no primeiro quadro, já no lugar.
  let along: number | null = null;
  let time = 0;
  let energy = 0;
  let lastInput = 0;
  let lastFrame = 0;
  let frame = 0;
  let lastScroll = 0;
  // Dormindo, soma amostras do mesmo quadro até a imagem ficar lisa.
  let rest: { shot: GemFrame; cast: Backdrop | null; count: number } | null =
    null;
  // O boneco da história: chega depois, quando ela está perto.
  let cast: Cast | null = null;

  function wake() {
    lastInput = performance.now();
    rest = null;
    if (!frame) {
      lastFrame = 0;
      frame = requestAnimationFrame(tick);
    }
  }

  // A casca da pedra bruta chega depois: quem já está na história precisa de um quadro novo.
  gem.rough.then(wake, () => undefined);

  // Traz o boneco quando um lugar dele está a algumas telas: a história ou o aceno do fim.
  // Sem ele, ficam a caixa e a imagem parada. De celular deitado a história é uma lista: o
  // lugar dela só entra na conta quando a tela vira.
  let called = false;
  const near = new IntersectionObserver(
    (places) => {
      if (called || !places.some((place) => place.isIntersecting)) return;
      called = true;
      near.disconnect();
      import("./figure/cast")
        .then(({ startCast }) => startCast(gem.gl, { small }))
        .then((made) => {
          if (abort.signal.aborted) return;
          cast = made;
          cast.resize(size.width / size.height);
          setCast(true);
          wake();
        })
        .catch(() => undefined);
    },
    { rootMargin: "300% 0px" },
  );
  function invite() {
    if (called) return;
    for (const place of [
      act()?.section,
      document.querySelector("[data-figure]"),
    ]) {
      if (place) near.observe(place);
    }
  }

  function resize() {
    // O celular muda a altura da janela ao esconder a barra: o canvas usa a maior (100lvh).
    size.width = canvas.clientWidth;
    size.height = canvas.clientHeight;
    density = devicePixelRatio;
    gem!.resize(size.width, size.height, ratio());
    cast?.resize(size.width / size.height);
    page.measure(size.width, size.height, small ? 1 : 0.75);
    gem!.words(page.outlines);
    stale = true;
    invite();
    wake();
  }

  // Esconder a barra do celular muda a altura da janela, não a do canvas (100lvh): refazer
  // as texturas ali travaria a rolagem à toa.
  let density = 0;
  function onResize() {
    if (
      canvas.clientWidth === size.width &&
      canvas.clientHeight === size.height &&
      devicePixelRatio === density
    ) {
      return repaint();
    }
    resize();
  }

  // Lugar de uma parada na cena: a janela tem altura 2, com o zero no meio.
  function placeOf({ element }: Stop) {
    const box = element.getBoundingClientRect();
    const unit = 2 / size.height;
    return {
      middle: box.top + box.height / 2,
      x: (box.left + box.width / 2 - size.width / 2) * unit,
      y: (size.height / 2 - box.top - box.height / 2) * unit,
      z: 0,
      size:
        Math.min(
          box.width / (2 * OUTLINE.width),
          box.height / (2 * OUTLINE.height),
        ) * unit,
    };
  }

  function settle(now: number) {
    frame = 0;
    if (!rest) return tick(now);
    if (rest.count > REST_SAMPLES) return;
    gem!.draw({ ...rest.shot, still: rest.count }, page.marks(), rest.cast);
    rest.count += 1;
    frame = requestAnimationFrame(settle);
  }

  function tick(now: number) {
    // Em tela de 120 Hz ou mais, metade dos quadros basta. Rolando não: a pedra e o contorno
    // das letras andam junto com a página.
    if (lastFrame && now - lastFrame < 12 && now - lastScroll > 200) {
      frame = requestAnimationFrame(tick);
      return;
    }
    frame = 0;
    // O relógio do primeiro quadro pode vir de antes da partida: tempo negativo não vale.
    const dt = lastFrame ? clamp((now - lastFrame) / 1000, 0, 0.05) : 0.016;
    if (lastFrame && pace.frame(now - lastFrame)) {
      gem!.resize(size.width, size.height, ratio());
      cast?.resize(size.width / size.height);
    }
    lastFrame = now;

    const awake = now - lastInput < REST_AFTER || drag !== null;
    energy = mix(energy, awake ? 1 : 0, follow(dt, awake ? 3 : 1.5));
    time += dt * energy;

    const showing = cast?.play({
      width: size.width,
      height: size.height,
      dt,
      clock: time,
      pointer,
    });
    const held = (stop: Stop) =>
      stop.element === showing?.stop ? showing.gem : null;
    const places = stops.map((stop) => {
      const mine = held(stop);
      if (!mine) return placeOf(stop);
      return { ...mine, middle: (1 - mine.y) * 0.5 * size.height };
    });
    const middles = places.map((place) => place.middle / size.height - 0.5);
    const flies = flights(middles, small ? NEAR_SMALL : NEAR, apart);
    const leg = route(middles, flies);
    const target = leg.index + leg.travel;
    along = glide(along ?? target, target, follow(dt, GLIDE), flies);
    const index = Math.floor(along);
    const travel = along - index;
    const from = places[index]!;
    const to = places[index + 1] ?? from;
    const stopA = stops[index]!;
    const stopB = stops[index + 1] ?? stopA;
    const stoneA = stoneAt(stopA.element);
    const stoneB = stoneAt(stopB.element);
    // Ângulo da pedra num eixo: a pose das duas paradas mais o giro que cada uma pede.
    // Nas mãos do boneco, a pose é a que ele dá.
    const turnOn = (axis: 0 | 1 | 2) =>
      mix(
        held(stopA)?.turn[axis] ?? stopA.turn[axis] + stoneA.turn[axis],
        held(stopB)?.turn[axis] ?? stopB.turn[axis] + stoneB.turn[axis],
        travel,
      );
    const show = mix(stoneA.show, stoneB.show, travel);
    const spark = flash + mix(stoneA.spark, stoneB.spark, travel);
    const air = Math.sin(Math.PI * travel);

    // Arrasto com inércia; solto, volta devagar para a pose.
    if (!drag) {
      spin.x += spin.vx * dt;
      spin.y += spin.vy * dt;
      const calm = Math.exp(-dt * 1.8);
      spin.vx *= calm;
      spin.vy *= calm;
      const home = Math.exp(-dt * 0.7);
      spin.x *= home;
      spin.y *= home;
    }
    flash *= Math.exp(-dt * 2.6);

    const reach = follow(dt, 6);
    const span = size.width / size.height;
    light.x = mix(
      light.x,
      pointer.known
        ? pointer.x * span * 1.25
        : REST_LIGHT[0] * Math.cos(time * 0.5),
      reach,
    );
    light.y = mix(
      light.y,
      pointer.known ? pointer.y * 1.35 + 0.15 : REST_LIGHT[1],
      reach,
    );

    const x = mix(from.x, to.x, travel);
    const y = mix(from.y, to.y, travel);
    const sway = energy * IDLE_SWAY;
    const middle = (1 - y) * 0.5 * size.height;
    const ground = page.groundAt(
      ((x / span) * 0.5 + 0.5) * size.width,
      middle,
      size.height * 0.5,
    );
    const night = 1 - clamp(luminance(ground) * 1.02);
    const shot: GemFrame = {
      x,
      y,
      z: mix(from.z, to.z, travel) + air * 0.35,
      size: mix(from.size, to.size, travel),
      cut: mix(
        held(stopA)?.cut ?? stoneA.cut,
        held(stopB)?.cut ?? stoneB.cut,
        travel,
      ),
      // No voo ela rola meia volta sem virar de costas: a lapidação é igual dos dois lados.
      turn: turned(
        turnOn(0) + Math.sin(time * 0.7) * sway - air * 0.35 + spin.x,
        turnOn(1) +
          Math.sin(time * 0.55) * sway * 1.5 +
          Math.sin(Math.PI * 2 * travel) * 0.45 +
          spin.y,
        turnOn(2) + travel * Math.PI,
      ),
      light: [light.x, light.y, light.z],
      ground,
      night,
      // Vermelho sem verde: é o chão rubi.
      deep: clamp((ground[0] - ground[1]) * 1.6),
      shadow:
        mix(0.32, 0.6, night) *
        mix(
          held(stopA)?.shade ?? stopA.shade,
          held(stopB)?.shade ?? stopB.shade,
          travel,
        ),
      caustic: mix(1.5, 7, night * night) * (1 + spark * 2.5),
      glow: mix(0.03, 0.13, night) * (1 + spark * 3),
      fade: leg.fade * show,
    };

    // Fora da tela, com folga para a luz que ela espalha.
    const visible =
      (Math.abs(y) < 1 + shot.size * 2.2 && shot.fade > 0) || !!showing;
    let backdrop: Backdrop | null = null;
    // O primeiro quadro sai sempre, mesmo longe do rubi: é ele que esquenta a placa.
    if (visible || !warm) {
      if (stale) {
        page.paint();
        gem!.page(page.canvas);
        stale = false;
      }
      if (showing) {
        const around = page.groundAt(...showing.center, size.height * 0.3);
        backdrop = showing.paint(
          shot,
          around,
          1 - clamp(luminance(around) * 1.02),
          spark,
        );
      }
      gem!.draw(visible ? shot : { ...shot, fade: 0 }, page.marks(), backdrop);
      warm = painted = true;
    } else if (painted) {
      gem!.clear();
      painted = false;
    }

    const moving =
      along !== target ||
      showing?.busy === true ||
      drag !== null ||
      flash > 0.01 ||
      Math.abs(spin.x) + Math.abs(spin.y) > 0.004 ||
      Math.abs(spin.vx) + Math.abs(spin.vy) > 0.01;
    if (visible && (energy > 0.01 || moving)) {
      frame = requestAnimationFrame(tick);
    } else {
      lastFrame = 0;
      if (visible) {
        rest = { shot, cast: backdrop, count: 1 };
        frame = requestAnimationFrame(settle);
      }
    }
  }

  const abort = new AbortController();
  const quiet = { signal: abort.signal, passive: true };
  const repaint = () => {
    stale = true;
    wake();
  };
  addEventListener(
    "scroll",
    () => {
      lastScroll = performance.now();
      repaint();
    },
    quiet,
  );
  addEventListener("resize", onResize, quiet);
  addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "touch") {
        pointer.x = (event.clientX / size.width) * 2 - 1;
        pointer.y = 1 - (event.clientY / size.height) * 2;
        pointer.known = true;
      }
      if (drag?.id === event.pointerId) {
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        drag.moved += Math.abs(dx) + Math.abs(dy);
        drag.x = event.clientX;
        drag.y = event.clientY;
        spin.y += dx * 0.009;
        spin.vy = dx * 0.4;
        // Na vertical o toque é da rolagem.
        if (event.pointerType !== "touch") {
          spin.x += dy * 0.009;
          spin.vx = dy * 0.4;
        }
      }
      wake();
    },
    quiet,
  );
  for (const { element } of stops) {
    element.addEventListener(
      "pointerdown",
      (event) => {
        if (event.button !== 0) return;
        drag = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          moved: 0,
        };
        spin.vx = 0;
        spin.vy = 0;
        element.setPointerCapture(event.pointerId);
        wake();
      },
      quiet,
    );
    for (const type of ["pointerup", "pointercancel"] as const) {
      element.addEventListener(
        type,
        () => {
          // Clique sem arrastar: a pedra acende e gira.
          if (type === "pointerup" && drag && drag.moved < 6) {
            flash = 1;
            spin.vy = 7;
          }
          drag = null;
          wake();
        },
        quiet,
      );
    }
  }

  // Toque no boneco: ele acena de novo.
  addEventListener("pointerdown", wake, quiet);
  // Capa que termina de carregar aparece dentro da pedra.
  document.addEventListener("load", repaint, { ...quiet, capture: true });
  document.fonts.addEventListener("loadingdone", resize, quiet);
  canvas.addEventListener(
    "webglcontextlost",
    () => {
      stop();
      onLost();
    },
    { signal: abort.signal },
  );
  const observer = new ResizeObserver(repaint);
  observer.observe(document.body);

  function stop() {
    if (cast) setCast(false);
    abort.abort();
    observer.disconnect();
    near.disconnect();
    cancelAnimationFrame(frame);
    // Trava: nenhum evento atrasado religa o laço.
    frame = -1;
    canvas.remove();
  }

  resize();
  // O primeiro quadro sai antes de a imagem parada sumir: a troca não pisca.
  cancelAnimationFrame(frame);
  tick(performance.now());
  return stop;
}
