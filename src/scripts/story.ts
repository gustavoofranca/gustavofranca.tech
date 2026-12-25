import { figureOn, onCast, setAct } from "./gem/act";
import { mix } from "./gem/math";
import { setStone } from "./gem/stone";
import { STORY_LENGTH, storyAt } from "@/lib/storyline";

// Anda a história do rubi com a rolagem: os quadros passam para o lado, a caixa cai e se
// abre, e a pedra sobe dela, é lapidada e fica pronta. O CSS decide se a seção fica presa
// (story.css); quando não fica, não há nada a fazer aqui.

// Tamanho da pedra: dentro da caixa ela cabe com folga, acima dela já cresceu, e no palco
// vai enchendo o lugar da casca que perde.
const INSIDE = 0.34;
const ABOVE = 0.5;
const ROUGH = 0.84;
const GROWN = 1.12;
// Alturas em lados da caixa: quanto a caixa afunda ao abrir e onde a pedra para, no fundo e
// acima dela.
const SINK = 0.3;
const DEEP = 0.1;
const HIGH = -0.84;
// Quanto a palavra gigante se atrasa em relação ao quadro dela.
const LAG = 0.24;
// As abas: deitadas quando fechadas, passam da vertical e caem para fora.
const SHUT = -90;
const SWING = -212;
const FULL_TURN = Math.PI * 2;

export function startStory(): () => void {
  const section = document.querySelector<HTMLElement>("[data-story]");
  if (!section) return () => undefined;
  const all = (name: string) => [
    ...section.querySelectorAll<HTMLElement>(`[data-story-${name}]`),
  ];
  const tracks = all("track");
  const words = all("word");
  const boxes = all("box");
  const flaps = all("flap");
  const [shade] = all("shade");
  // Sem 3D, a imagem da pedra bruta faz a cena da caixa.
  const [raw] = all("raw");
  const gem = section.querySelector<HTMLElement>("[data-gem]")!;
  const stage = tracks[0]!.parentElement!;
  const [mark] = all("mark");

  let live = false;
  let size = { width: 0, height: 0, box: 0, start: 0, travel: 1 };
  let shown = NaN;

  function clear() {
    for (const element of [...tracks, ...words, ...boxes, ...flaps, gem]) {
      element.style.transform = "";
    }
    boxes.forEach((box) => (box.style.visibility = ""));
    if (shade) shade.style.opacity = "";
    if (raw) raw.style.transform = raw.style.opacity = "";
    gem.style.pointerEvents = "";
    setStone(gem, null);
    setAct(null);
    shown = NaN;
  }

  function measure() {
    live = getComputedStyle(stage).position === "sticky";
    if (!live) return clear();
    // O palco começa depois do corte do topo da seção.
    const start = parseFloat(getComputedStyle(section!).paddingTop);
    size = {
      width: stage.clientWidth,
      height: stage.clientHeight,
      box: boxes[0]!.firstElementChild!.clientWidth,
      start,
      travel: section!.offsetHeight - start - stage.clientHeight,
    };
    shown = NaN;
    render();
  }

  function render() {
    if (!live) return;
    const past = -section!.getBoundingClientRect().top - size.start;
    const time = (past / size.travel) * STORY_LENGTH;
    // Longe da seção, um acerto final e mais nada.
    const near = Math.max(-2, Math.min(STORY_LENGTH + 0.01, time));
    if (near === shown) return;
    shown = near;
    const now = storyAt(near);
    setAct({
      time: near,
      section: section!,
      cut: size.start,
      stage,
      gem,
      mark: mark!,
    });
    const { width, height, box } = size;

    for (const track of tracks) {
      track.style.transform = `translate3d(${-now.panel * width}px, 0, 0)`;
    }
    words.forEach((word, i) => {
      word.style.transform = `translate3d(${(i - now.panel) * width * LAG}px, 0, 0)`;
    });

    // A caixa cai de fora da janela: antes disso não existe, senão passaria por cima do
    // capítulo anterior. Fica no palco até o quadro dela ir embora, e vai junto.
    const gone = Math.max(0, now.panel - 1);
    const sink = now.lid * box * SINK;
    const fall = (1 - now.drop) * -height * 1.2 + sink;
    for (const one of boxes) {
      one.style.visibility = now.drop > 0 && gone < 1 ? "" : "hidden";
      one.style.transform = `translate3d(${-gone * width}px, ${fall}px, 0) rotateX(-24deg) rotateY(${mix(-60, -33, now.drop)}deg)`;
    }
    if (shade) shade.style.opacity = String(now.drop ** 6);
    const tall = box * 0.42;
    for (const flap of flaps) {
      const side = flap.dataset["storyFlap"]!;
      // Primeiro as abas dos lados, depois a da frente e a de trás.
      const late = side === "0" || side === "180" ? 0 : 0.25;
      const open = Math.max(0, Math.min(1, (now.lid - late) / 0.75));
      flap.style.transform = `rotateY(${side}deg) translate3d(0, ${-tall}px, ${box / 2}px) rotateX(${SHUT + SWING * open}deg)`;
    }

    // Do quadro da caixa para o seguinte a pedra fica no palco e vai para o meio dele.
    const stay = Math.min(1, gone);
    const grown = mix(ROUGH, 1, now.cut) * mix(1, GROWN, now.finale);
    const risen = mix(INSIDE, ABOVE, now.rise);
    const above = sink + box * mix(DEEP, HIGH, now.rise);
    // Com o boneco, quem segura a pedra é ele (figure/cast.ts).
    if (!figureOn()) {
      gem.style.transform = `translate3d(0, ${above * (1 - stay)}px, 0) scale(${mix(risen, grown, stay)})`;
    }
    if (raw) {
      raw.style.opacity = String(now.show);
      raw.style.transform = `translate3d(${-gone * width}px, ${above}px, 0) scale(${risen})`;
    }
    gem.style.pointerEvents = now.show > 0 ? "" : "none";
    setStone(gem, {
      cut: now.cut,
      show: now.show,
      turn: [
        0,
        (now.rise - 1) * 1.2 +
          Math.sin(now.cut * FULL_TURN) * 0.45 +
          now.finale * FULL_TURN,
        // Na lapidação ela roda, como presa ao torno.
        now.cut * FULL_TURN,
      ],
      spark: Math.sin(Math.PI * now.finale),
    });
  }

  const abort = new AbortController();
  const options = { signal: abort.signal, passive: true };
  addEventListener("scroll", render, options);
  addEventListener("resize", measure, options);
  onCast(measure);
  measure();
  return () => {
    abort.abort();
    onCast(null);
    live = false;
    clear();
  };
}
