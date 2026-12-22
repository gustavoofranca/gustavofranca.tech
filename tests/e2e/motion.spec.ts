import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { drawsBySoftware } from "./helpers/renderer";

// Movimento e interação (docs/adr/0004-movimento-e-interacao.md e 0008-home-em-capitulos.md).
// O reset global de movimento reduzido não alcança scroll-driven, view transitions nem JS:
// cada efeito precisa desligar sozinho, e é isso que este arquivo confere. Os efeitos em
// CSS (animation-timeline) seguem valendo onde o GSAP não assume.

const PAGES = ["/", "/sobre", "/projetos", "/projetos/lumina"];

// Guarda no <html> o que a view transition animou na página que acabou de abrir:
// data-reveal diz se houve transição; data-vt lista os pseudo-elementos animados.
async function recordViewTransition(page: Page) {
  await page.addInitScript(() => {
    addEventListener("pagereveal", (event) => {
      const { viewTransition } = event as PageRevealEvent;
      document.documentElement.dataset["reveal"] = viewTransition
        ? "transition"
        : "plain";
      void viewTransition?.ready.then(() => {
        const names = document
          .getAnimations()
          .map((a) =>
            a.effect instanceof KeyframeEffect ? a.effect.pseudoElement : null,
          );
        document.documentElement.dataset["vt"] = names.join(" ");
      });
    });
  });
}

// Nome da animação no elemento (ou pseudo-elemento), "-" se ele não existe na página.
async function animationOf(page: Page, selector: string, pseudo?: string) {
  return page.evaluate(
    ([sel, pse]) => {
      const el = document.querySelector(sel ?? "");
      return el ? getComputedStyle(el, pse).animationName : "-";
    },
    [selector, pseudo],
  );
}

test.describe("com movimento reduzido", () => {
  test.use({ reducedMotion: "reduce" });

  for (const path of PAGES) {
    test(`${path}: nada anima e o conteúdo aparece inteiro`, async ({
      page,
    }) => {
      await page.goto(path);
      const card = page.getByTestId("project-card").first();
      if ((await card.count()) > 0) {
        await card.hover({ position: { x: 30, y: 200 } });
        await card.hover({ position: { x: 60, y: 220 } });
      }
      await page.evaluate(() => window.scrollTo(0, 1500));

      // Nenhuma animação (keyframes, scroll); transição só a de cor e opacidade do
      // hover, quase instantânea pelo reset de global.css.
      const running = await page.evaluate(() =>
        document.getAnimations().map((animation) => ({
          keyframes: animation instanceof CSSAnimation,
          duration: Number(animation.effect?.getTiming().duration ?? 0),
        })),
      );
      expect(running.filter((animation) => animation.keyframes)).toEqual([]);
      for (const { duration } of running) {
        expect(duration).toBeLessThanOrEqual(0.01);
      }
      for (const [selector, pseudo] of [
        ["ol.timeline", "::before"],
        [".timeline-dot", "::after"],
        ["[data-testid=reading-progress]"],
        [".hero-stage"],
      ] as const) {
        expect(["none", "-"]).toContain(
          await animationOf(page, selector, pseudo),
        );
      }
      // A barra de leitura não aparece parada (seria um progresso falso).
      const progress = page.getByTestId("reading-progress");
      if ((await progress.count()) > 0) await expect(progress).toBeHidden();

      if ((await card.count()) > 0) {
        // Sem estilo inline e sem zoom na capa.
        expect(await card.getAttribute("style")).toBeNull();
        await expect(card.locator("img")).toHaveCSS("scale", "none");
      }

      // Nada de conteúdo escondido esperando animação.
      const hidden = await page
        .locator("main :is(h1, h2, h3, p, li, img)")
        .evaluateAll(
          (els) =>
            els.filter(
              (el) =>
                el.checkVisibility() &&
                Number(getComputedStyle(el).opacity) < 1,
            ).length,
        );
      expect(hidden).toBe(0);
    });
  }

  // Sem isMobile: na emulação de celular a transição é abortada de qualquer jeito, e o
  // teste passaria sem provar nada.
  test.describe("ao abrir um projeto", () => {
    test.use({ isMobile: false, hasTouch: false });

    test("o clique no cartão troca de página sem transição", async ({
      page,
    }) => {
      await recordViewTransition(page);
      await page.goto("/projetos");
      await page.getByTestId("project-card").first().locator("h3 a").click();
      await expect(page.getByTestId("case-cover")).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute(
        "data-reveal",
        "plain",
      );
      await expect(page.locator("html")).not.toHaveAttribute("data-vt");
    });
  });
});

// Mouse de verdade: força um contexto de desktop também no projeto "mobile".
test.describe("com mouse e sem movimento reduzido", () => {
  test.use({
    reducedMotion: "no-preference",
    isMobile: false,
    hasTouch: false,
    viewport: { width: 1280, height: 800 },
  });

  test("passar o mouse na linha dá zoom na capa, sem estilo inline nem violar a CSP", async ({
    page,
  }) => {
    const violations: string[] = [];
    page.on("console", (message) => {
      if (/content security policy/i.test(message.text())) {
        violations.push(message.text());
      }
    });
    await page.goto("/projetos");
    const card = page.getByTestId("project-card").first();
    await card.scrollIntoViewIfNeeded();
    await card.hover({ position: { x: 40, y: 100 } });
    await expect(card.locator("img")).toHaveCSS("scale", "1.03");
    expect(await card.getAttribute("style")).toBeNull();
    expect(violations).toEqual([]);
  });

  test("o nome sai do topo preso à rolagem", async ({ page }) => {
    await page.goto("/");
    expect(await animationOf(page, ".hero-stage")).toBe("hero-exit");
    const stage = () =>
      page.evaluate(() => {
        const style = getComputedStyle(document.querySelector(".hero-stage")!);
        return { transform: style.transform, opacity: style.opacity };
      });
    const top = await stage();
    expect(["none", "matrix(1, 0, 0, 1, 0, 0)"]).toContain(top.transform);
    expect(top.opacity).toBe("1");

    await page.evaluate(() => window.scrollTo(0, window.innerHeight * 0.6));
    await expect
      .poll(async () => Number((await stage()).opacity))
      .toBeLessThan(1);

    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(async () => (await stage()).opacity).toBe("1");
  });

  // A capa do cartão vira a capa do estudo de caso (ADR 0005). Enter é o mesmo caminho
  // do clique: os dois deixam o foco no link.
  for (const path of ["/projetos", "/en/projects"]) {
    for (const how of ["clique", "Enter"] as const) {
      test(`${path}: a capa acompanha a troca de página (${how})`, async ({
        page,
      }) => {
        await recordViewTransition(page);
        await page.goto(path);
        const link = page.getByTestId("project-card").first().locator("h3 a");
        if (how === "clique") {
          await link.click();
        } else {
          await link.focus();
          await page.keyboard.press("Enter");
        }
        await expect(page.locator("html")).toHaveAttribute(
          "data-vt",
          /::view-transition-group\(project-cover\)/,
        );
      });
    }
  }

  // Nome repetido na página faz o navegador pular a transição inteira.
  test("só o cartão com o link em foco leva o nome da capa", async ({
    page,
  }) => {
    await page.goto("/projetos");
    const named = () =>
      page.evaluate(() =>
        [...document.querySelectorAll("body *")].flatMap((el) =>
          getComputedStyle(el).viewTransitionName === "project-cover"
            ? [el.closest("article")?.querySelector("h3")?.textContent?.trim()]
            : [],
        ),
      );
    expect(await named()).toEqual([]);

    const second = page.getByTestId("project-card").nth(1);
    await second.locator("h3 a").focus();
    expect(await named()).toEqual([
      (await second.locator("h3").textContent())?.trim(),
    ]);
  });

  test("a barra de leitura existe na home e nos estudos de caso", async ({
    page,
  }) => {
    for (const path of ["/", "/en", "/projetos/lumina"]) {
      await page.goto(path);
      const progress = page.getByTestId("reading-progress");
      await expect(progress).toHaveCount(1);
      // No topo ela está em scaleX(0), largura zero: aparece depois de rolar.
      await expect(progress).toHaveCSS("display", "block");
      await page.evaluate(() => window.scrollTo(0, 2000));
      expect(await animationOf(page, "[data-testid=reading-progress]")).toBe(
        "reading-progress",
      );
    }

    for (const path of ["/sobre", "/projetos"]) {
      await page.goto(path);
      await expect(page.getByTestId("reading-progress")).toHaveCount(0);
    }
  });

  test("na lista de projetos, o mouse sobre um cartão apaga os outros", async ({
    page,
  }) => {
    await page.goto("/projetos");
    const items = page.locator("li[data-project-slug]");
    const first = items.nth(0);
    const second = items.nth(1);
    await page.getByTestId("project-card").first().hover();
    await expect(second).toHaveCSS("opacity", "0.45");
    await expect(first).toHaveCSS("opacity", "1");

    await page.mouse.move(0, 0);
    await expect(first).toHaveCSS("opacity", "1");
    await expect(second).toHaveCSS("opacity", "1");

    // Foco por teclado: Tab até o link do segundo cartão (mouse fora da lista).
    const link = page.getByTestId("project-card").nth(1).locator("h3 a");
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press("Tab");
      if (await link.evaluate((el) => el === document.activeElement)) break;
    }
    await expect(link).toBeFocused();
    await expect(first).toHaveCSS("opacity", "0.45");
    await expect(second).toHaveCSS("opacity", "1");
  });

  test("o nome do topo alarga sob o bloco com o mouse e a altura não varia", async ({
    page,
  }) => {
    const violations: string[] = [];
    page.on("console", (message) => {
      if (/content security policy/i.test(message.text())) {
        violations.push(message.text());
      }
    });
    await page.goto("/");
    const hero = page.getByTestId("hero");
    const last = page.locator("[data-hero-name] > span").last();
    const stretch = () =>
      last.evaluate((el) => getComputedStyle(el).fontStretch);
    const before = await stretch();
    const height = (await hero.boundingBox())!.height;
    await page.mouse.move(40, 300);
    await page.mouse.move(1200, 300, { steps: 8 });
    await expect.poll(stretch).not.toBe(before);
    await expect
      .poll(async () => parseFloat(await stretch()))
      .toBeGreaterThan(100);
    expect((await hero.boundingBox())!.height).toBe(height);
    expect(violations).toEqual([]);
  });

  test("o nome do topo não se move com movimento reduzido", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const last = page.locator("[data-hero-name] > span").last();
    const stretch = () =>
      last.evaluate((el) => getComputedStyle(el).fontStretch);
    const before = await stretch();
    await page.mouse.move(40, 300);
    await page.mouse.move(1200, 300, { steps: 8 });
    await page.waitForTimeout(400);
    expect(await stretch()).toBe(before);
  });

  test("na stack, o número da área acende em accent com o mouse", async ({
    page,
  }) => {
    await page.goto("/");
    const accent = await page.evaluate(() => {
      const probe = document.createElement("span");
      probe.style.setProperty("color", "var(--accent)");
      document.body.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    });
    const row = page.getByTestId("stack-area").first();
    const number = row.locator(":scope > span[aria-hidden=true]");
    await row.scrollIntoViewIfNeeded();
    await expect(number).not.toHaveCSS("color", accent);
    await row.getByRole("heading").hover();
    await expect(number).toHaveCSS("color", accent);
  });

  test("a linha do tempo acende com o scroll", async ({ page }) => {
    await page.goto("/sobre");
    expect(await animationOf(page, "ol.timeline", "::before")).toBe(
      "timeline-grow",
    );
    expect(await animationOf(page, ".timeline-dot", "::after")).toBe(
      "timeline-light",
    );
  });
});

test("transição entre páginas declarada e cabeçalho parado", async ({
  page,
}) => {
  await page.goto("/");
  const declared = await page.evaluate(() => {
    const rules = (list: CSSRuleList): string[] =>
      [...list].flatMap((rule) =>
        "cssRules" in rule && rule.cssRules instanceof CSSRuleList
          ? rules(rule.cssRules)
          : [rule.cssText],
      );
    return [...document.styleSheets]
      .flatMap((sheet) => rules(sheet.cssRules))
      .some((text) => /@view-transition\s*\{\s*navigation:\s*auto/.test(text));
  });
  expect(declared).toBe(true);
  await expect(page.locator("body > header")).toHaveCSS(
    "view-transition-name",
    "site-header",
  );
});

// Só um elemento visível por página pode ter o nome; dois, e o navegador pula a
// transição. A 404 tem dois cabeçalhos (PT e EN) e o script esconde um.
for (const path of ["/", "/en/", "/sobre", "/nao-existe", "/en/nao-existe"]) {
  test(`${path}: um só cabeçalho com view-transition-name`, async ({
    page,
  }) => {
    await page.goto(path);
    const named = await page.evaluate(
      () =>
        [...document.querySelectorAll("body *")].filter(
          (el) =>
            getComputedStyle(el).viewTransitionName === "site-header" &&
            el.checkVisibility(),
        ).length,
    );
    expect(named).toBe(1);
  });
}

test("o item da página atual no menu tem o sublinhado cheio", async ({
  page,
}) => {
  await page.goto("/sobre");
  const scales = await page
    .locator("header nav a")
    .evaluateAll((links) =>
      links.map((a) => [
        a.getAttribute("aria-current"),
        getComputedStyle(a, "::after").scale,
      ]),
    );
  expect(scales).toEqual([
    [null, "0 1"],
    ["page", "1"],
    [null, "0 1"],
  ]);
});

// Cursor próprio (src/scripts/motion/cursor.ts): chega com o chunk de movimento.
test.describe("cursor próprio", () => {
  test.use({
    reducedMotion: "no-preference",
    isMobile: false,
    hasTouch: false,
    viewport: { width: 1280, height: 800 },
  });

  const widthOf = (target: Locator) =>
    target.evaluate((el) => parseFloat(getComputedStyle(el).width));

  async function open(page: Page) {
    await page.goto("/");
    await expect(page.locator("html")).toHaveClass(/motion-on/);
    await page.mouse.move(640, 400);
  }

  test("o anel segue o mouse e vira pílula em volta do link", async ({
    page,
  }) => {
    const violations: string[] = [];
    page.on("console", (message) => {
      if (/content security policy/i.test(message.text())) {
        violations.push(message.text());
      }
    });
    await open(page);
    const cursor = page.locator(".cursor");
    await expect(cursor).toHaveAttribute("aria-hidden", "true");
    await expect(cursor).toHaveCSS("pointer-events", "none");
    await expect(cursor).toHaveCSS("width", "34px");

    const link = page
      .locator("body > header")
      .getByRole("link", { name: "Projetos" });
    await link.hover();
    // Texto solto: mede as letras, não a área de clique.
    const width = await link.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getBoundingClientRect().width;
    });
    await expect
      .poll(async () => Math.abs((await widthOf(cursor)) - width - 24))
      .toBeLessThanOrEqual(2);
    // O ponto vira a borda colada por dentro (4 px menor), sem preenchimento.
    const core = cursor.locator(".cursor-core");
    await expect
      .poll(async () => Math.abs((await widthOf(core)) - width - 20))
      .toBeLessThanOrEqual(2);
    await expect(core).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    // Raio em px: em porcentagem o anel fica quadrado.
    await expect(cursor).toHaveCSS("border-top-left-radius", /px$/);
    // A seta do sistema continua.
    await expect(link).toHaveCSS("cursor", "pointer");
    expect(violations).toEqual([]);
  });

  test("no botão reto o anel é reto, igual dos quatro lados e longe do vizinho", async ({
    page,
  }) => {
    await open(page);
    const cursor = page.locator(".cursor");
    const button = page
      .getByRole("main")
      .getByRole("link", { name: "Falar comigo" })
      .first();
    // Perto do canto: o anel não pode ser puxado para o ponteiro.
    await button.hover({ position: { x: 4, y: 4 } });
    await expect(cursor).toHaveCSS("border-top-left-radius", "0px");
    const box = (await button.boundingBox())!;
    const gaps = async () => {
      const ring = (await cursor.boundingBox())!;
      return [
        box.x - ring.x,
        box.y - ring.y,
        ring.x + ring.width - box.x - box.width,
        ring.y + ring.height - box.y - box.height,
      ];
    };
    await expect
      .poll(async () => (await gaps()).every((gap) => Math.abs(gap - 6) <= 1))
      .toBe(true);
    const neighbour = (await page
      .getByRole("link", { name: "Ver projetos" })
      .boundingBox())!;
    expect((await cursor.boundingBox())!.x).toBeGreaterThan(
      neighbour.x + neighbour.width,
    );
  });

  test("some com a paleta aberta", async ({ page }) => {
    await open(page);
    const cursor = page.locator(".cursor");
    await expect(cursor).toBeVisible();
    // O atalho só responde depois que a ilha hidrata: repete até abrir (palette.spec.ts).
    await expect(async () => {
      if (!(await page.locator("dialog[open]").count())) {
        await page.keyboard.press("Control+K");
      }
      await expect(page.locator("dialog[open]")).toHaveCount(1, {
        timeout: 500,
      });
    }).toPass();
    await expect(cursor).toBeHidden();
    await page.keyboard.press("Escape");
    await expect(cursor).toBeVisible();
  });

  test("não existe com movimento reduzido", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await page.mouse.move(640, 400);
    await expect(page.locator(".cursor")).toHaveCount(0);
  });
});

// Toque: ponteiro grosso, sem hover. O script não liga e a capa não aumenta.
test.describe("no toque", () => {
  test.use({
    reducedMotion: "no-preference",
    isMobile: true,
    hasTouch: true,
    viewport: { width: 412, height: 915 },
  });

  test("o cursor próprio não é criado", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveClass(/motion-on/);
    await expect(page.locator(".cursor")).toHaveCount(0);
  });

  test("passar o ponteiro na linha não dá zoom", async ({ page }) => {
    await page.goto("/projetos");
    const card = page.getByTestId("project-card").first();
    await card.scrollIntoViewIfNeeded();
    await card.hover({ position: { x: 40, y: 200 } });
    await card.hover({ position: { x: 70, y: 230 } });
    expect(await card.getAttribute("style")).toBeNull();
    await expect(card.locator("img")).toHaveCSS("scale", "none");
  });
});

// Resposta ao clique (utilitário `pressable`). O mouse sai do botão antes de soltar: o
// teste não navega nem envia.
const PRESSABLE = [
  {
    path: "/",
    name: "botão principal do hero",
    find: (page: Page) => page.getByRole("link", { name: "Ver projetos" }),
  },
  {
    path: "/projetos",
    name: "primeiro botão do filtro",
    find: (page: Page) =>
      page.getByRole("group", { name: "Tipo" }).getByRole("button").first(),
  },
  {
    path: "/contato",
    name: "Enviar mensagem",
    find: (page: Page) => page.getByRole("button", { name: "Enviar mensagem" }),
  },
];

// Segura o botão do mouse sobre o elemento e espera a transição acabar: sem a espera,
// um `scale: none` passaria antes de o botão começar a encolher.
async function press(page: Page, target: Locator) {
  await target.hover();
  await page.mouse.down();
  await target.evaluate((el) =>
    Promise.all(el.getAnimations().map((animation) => animation.finished)),
  );
}

async function release(page: Page) {
  await page.mouse.move(2, 2);
  await page.mouse.up();
}

test.describe("clique nos botões", () => {
  // Mouse de verdade também no projeto "mobile".
  test.use({
    isMobile: false,
    hasTouch: false,
    viewport: { width: 1280, height: 800 },
  });

  for (const { path, name, find } of PRESSABLE) {
    test(`${path}: ${name} encolhe enquanto pressionado`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.goto(path);
      const target = find(page);
      await press(page, target);
      await expect(target).toHaveCSS("scale", "0.97");
      await release(page);
      await expect(target).toHaveCSS("scale", "none");
    });

    test(`${path}: ${name} não se move com movimento reduzido`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path);
      const target = find(page);
      await press(page, target);
      await expect(target).toHaveCSS("scale", "none");
      await release(page);
    });
  }

  test("botão de envio desabilitado não encolhe", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/contato");
    const send = page.getByRole("button", { name: "Enviar mensagem" });
    await send.evaluate((el: HTMLButtonElement) => (el.disabled = true));
    await press(page, send);
    await expect(send).toHaveCSS("scale", "none");
    await release(page);
  });
});

// Camadas do Lumina (ADR 0006): a pilha começa quase fechada, abre com a rolagem e
// fecha ao voltar. Com a seção presa (a partir de 768 px, motion no ar) quem comanda é o
// ScrollTrigger; sem prender, a view-timeline da cena. Sem animação por rolagem ou com
// movimento reduzido, fica aberta e parada.
const LAYERS_VIEWPORTS = [
  { width: 1280, height: 800, open: 120 },
  { width: 768, height: 1024, open: 120 },
  { width: 360, height: 780, open: 96 },
] as const;

// Rola até o centro da cena ficar a `fraction` da altura da janela e devolve o
// translateZ (m43) da placa de cima.
async function liftAt(page: Page, fraction: number) {
  await page.getByTestId("layers-scene").evaluate((scene, f) => {
    const box = scene.getBoundingClientRect();
    window.scrollBy(0, box.top + box.height / 2 - f * window.innerHeight);
  }, fraction);
  return lift(page);
}

async function lift(page: Page) {
  const layer = page.getByTestId("layer").first();
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(done)));
  return layer.evaluate(
    (el) => new DOMMatrix(getComputedStyle(el).transform).m43,
  );
}

// Rola para uma tela antes (-1) ou depois (1) do começo da seção presa.
async function liftAroundPin(page: Page, side: -1 | 1) {
  await page.evaluate((s) => {
    const spacer = document.querySelector(
      '[data-pin="lumina"]',
    )!.parentElement!;
    const top = spacer.getBoundingClientRect().top + scrollY;
    window.__motion!.lenis!.scrollTo(top + s * innerHeight, {
      immediate: true,
      force: true,
    });
  }, side);
  return lift(page);
}

test.describe("camadas do Lumina", () => {
  // Sem isMobile: o viewport de cada caso vem do teste, e a emulação de celular do
  // projeto "mobile" ignoraria a largura pedida.
  test.use({ isMobile: false, hasTouch: false });

  for (const { width, height, open } of LAYERS_VIEWPORTS) {
    test.describe(`${width}px`, () => {
      test.use({ viewport: { width, height } });

      test("abrem ao rolar e fecham ao voltar", async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "no-preference" });
        await page.goto("/");
        // Sem placa de vídeo (desenho por software) a home vira lista logo depois do load;
        // esperar isso evita que a altura da página mude no meio da medição. Com placa, a
        // cena fica e não há o que esperar.
        if (await drawsBySoftware(page)) {
          await expect(page.locator("[data-carousel]")).toHaveAttribute(
            "data-carousel-flat",
            "",
          );
        }
        // Fechada: 1,5 nível x 0,4 rem entre placas.
        if (width < 768) {
          await expect.poll(() => liftAt(page, 1)).toBeCloseTo(9.6, 0);
          await expect.poll(() => liftAt(page, 0.5)).toBeCloseTo(open, 0);
          await expect.poll(() => liftAt(page, 1)).toBeCloseTo(9.6, 0);
          return;
        }
        await expect(
          page.locator('.pin-spacer > [data-pin="lumina"]'),
        ).toHaveCount(1);
        await expect.poll(() => liftAroundPin(page, -1)).toBeCloseTo(9.6, 0);
        await expect.poll(() => liftAroundPin(page, 1)).toBeCloseTo(open, 0);
        await expect.poll(() => liftAroundPin(page, -1)).toBeCloseTo(9.6, 0);
      });

      test("com movimento reduzido ficam abertas e paradas", async ({
        page,
      }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.goto("/");
        expect(await liftAt(page, 0.95)).toBeCloseTo(open, 0);
        expect(await liftAt(page, 0.5)).toBeCloseTo(open, 0);
        const animated = await page
          .getByTestId("layer")
          .first()
          .evaluate((el) => getComputedStyle(el).animationName);
        expect(animated).toBe("none");
      });

      test("abertas, as quatro placas aparecem inteiras na janela", async ({
        page,
      }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.goto("/");
        await liftAt(page, 0.5);
        const scene = page.getByTestId("layers-scene");
        // A cena não recorta: com overflow: clip as placas perdiam os cantos.
        await expect(scene).toHaveCSS("overflow-x", "visible");
        await expect(scene).toHaveCSS("overflow-y", "visible");
        const rects = await page.getByTestId("layer").evaluateAll((plates) =>
          plates.map((plate) => {
            const { top, bottom, left, right } = plate.getBoundingClientRect();
            return { top, bottom, left, right };
          }),
        );
        expect(rects).toHaveLength(4);
        // Do topo da pilha para a base, com folga entre as placas.
        for (let i = 1; i < rects.length; i++) {
          const [above, below] = [rects[i - 1], rects[i]];
          expect(below!.top - above!.top).toBeGreaterThan(30);
        }
        for (const rect of rects) {
          expect(rect.left).toBeGreaterThanOrEqual(0);
          expect(rect.right).toBeLessThanOrEqual(width);
          expect(rect.top).toBeGreaterThanOrEqual(0);
          expect(rect.bottom).toBeLessThanOrEqual(height);
        }
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
      });
    });
  }
});

test.describe("frase-manifesto", () => {
  test.describe("movimento normal", () => {
    test.use({ reducedMotion: "no-preference" });
    test("sem o chunk, a camada de luz acende por palavra com a rolagem", async ({
      page,
    }) => {
      await page.route(/\/_astro\/motion\.[^/]*\.js$/, (route) =>
        route.abort(),
      );
      await page.goto("/");
      expect(await animationOf(page, ".manifesto-word", "::after")).toBe(
        "manifesto-light",
      );
    });
  });

  test.describe("movimento reduzido", () => {
    test.use({ reducedMotion: "reduce" });
    test("a camada some e a frase fica inteira em --fg", async ({ page }) => {
      await page.goto("/");
      expect(await animationOf(page, ".manifesto-word", "::after")).toBe(
        "none",
      );
      expect(
        await page.evaluate(
          () =>
            getComputedStyle(
              document.querySelector(".manifesto-word")!,
              "::after",
            ).content,
        ),
      ).toBe("none");
      const phrase = page.getByTestId("manifesto");
      await phrase.scrollIntoViewIfNeeded();
      await expect(phrase).toBeVisible();
      // O --fg do capítulo rubi da frase.
      await expect(phrase.locator(".manifesto-word").first()).toHaveCSS(
        "color",
        "rgb(255, 255, 255)",
      );
    });
  });
});

test.describe("barra de leitura com o carrossel preso", () => {
  test.use({
    isMobile: false,
    hasTouch: false,
    viewport: { width: 1280, height: 800 },
  });

  test("a camada some com a cena presa e volta fora dela", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    // Sem placa de vídeo o script marca a lista logo depois do load: esperar a marca antes
    // de tirá-la, ou ele a repõe.
    if (await drawsBySoftware(page)) {
      await expect(page.locator("[data-carousel]")).toHaveAttribute(
        "data-carousel-flat",
        "",
      );
    }
    // Sem placa de vídeo a cena vira lista (sem prender); aqui forçamos a cena presa, que
    // é só CSS (sticky + view-timeline), para medir a camada em qualquer máquina.
    await page.evaluate(() =>
      document
        .querySelector("[data-carousel]")
        ?.removeAttribute("data-carousel-flat"),
    );
    const layer = page.getByTestId("reading-progress-layer");
    await expect(layer).toHaveCSS("opacity", "1");
    const mid = await page.evaluate(() => {
      const r = document
        .querySelector("[data-carousel]")!
        .getBoundingClientRect();
      return window.scrollY + r.top + r.height / 2 - window.innerHeight / 2;
    });
    await page.evaluate(
      (y) => window.scrollTo({ top: y, behavior: "instant" }),
      mid,
    );
    await expect
      .poll(() => layer.evaluate((el) => +getComputedStyle(el).opacity))
      .toBeLessThan(0.5);
    await page.evaluate(() =>
      window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
    );
    await expect(layer).toHaveCSS("opacity", "1");
  });

  test("nos estudos de caso a camada fica visível", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/projetos/lumina");
    await page.evaluate(() => window.scrollTo(0, 1500));
    await expect(page.getByTestId("reading-progress-layer")).toHaveCSS(
      "opacity",
      "1",
    );
  });

  test("com movimento reduzido não há barra", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByTestId("reading-progress-layer")).toBeHidden();
  });
});

// Rolagem suave (Lenis, src/scripts/motion). O motor chega depois do load: cada teste
// espera a classe motion-on antes de interagir.
async function openWithEngine(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.locator("html")).toHaveClass(/\bmotion-on\b/);
}

// Distância do topo da seção ao fim do cabeçalho; cabeçalho que rola com a página não
// cobre nada, e a referência é o topo da janela.
function gapBelowHeader(page: Page, selector: string) {
  return page.evaluate((sel) => {
    const header = document.querySelector("body > header")!;
    const stuck = ["fixed", "sticky"].includes(
      getComputedStyle(header).position,
    );
    const edge = stuck ? header.getBoundingClientRect().bottom : 0;
    const top = document.querySelector(sel)!.getBoundingClientRect().top;
    return Math.abs(top - edge);
  }, selector);
}

test.describe("rolagem suave", () => {
  test.use({
    reducedMotion: "no-preference",
    isMobile: false,
    hasTouch: false,
    viewport: { width: 1280, height: 800 },
  });

  for (const how of ["clique", "Enter"] as const) {
    test(`"Ver projetos" (${how}) chega à seção e leva o foco`, async ({
      page,
    }) => {
      await openWithEngine(page);
      const link = page.getByRole("link", { name: "Ver projetos" });
      if (how === "clique") {
        await link.click();
      } else {
        await link.focus();
        await page.keyboard.press("Enter");
      }
      await expect
        .poll(() => gapBelowHeader(page, "#projetos"))
        .toBeLessThanOrEqual(4);
      await expect(page.locator("#projetos")).toBeFocused();
      expect(new URL(page.url()).hash).toBe("#projetos");
    });
  }

  test("página aberta com #projetos fica na seção", async ({ page }) => {
    await openWithEngine(page, "/#projetos");
    // O salto nativo já leva à seção; o foco nela só o motor dá.
    await expect(page.locator("#projetos")).toBeFocused();
    await expect
      .poll(() => gapBelowHeader(page, "#projetos"))
      .toBeLessThanOrEqual(4);
  });

  test("a roda sobre a lista da paleta rola a lista, não a página", async ({
    page,
  }) => {
    await openWithEngine(page);
    await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
    await expect(async () => {
      if (!(await page.locator("dialog[open]").count())) {
        await page.keyboard.press("Control+K");
      }
      await expect(page.locator("dialog[open]")).toHaveCount(1, {
        timeout: 500,
      });
    }).toPass();
    const list = page.locator("dialog[open] [cmdk-list]");
    await expect(list).toBeVisible();
    const before = await page.evaluate(() => scrollY);
    await list.hover();
    // Várias voltas: passa do fim da lista, onde a rolagem vazaria para a página.
    for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 400);
    await expect
      .poll(() => list.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(0);
    // Tempo para um deslize indevido aparecer.
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => scrollY)).toBe(before);
  });

  test("a roda sobre o campo de mensagem rola o campo, não a página", async ({
    page,
  }) => {
    await openWithEngine(page, "/contato");
    const field = page.getByLabel("Mensagem");
    await field.fill("linha\n".repeat(40));
    await field.evaluate((el) => (el.scrollTop = 0));
    await field.hover();
    const before = await page.evaluate(() => scrollY);
    await page.mouse.wheel(0, 120);
    await expect
      .poll(() => field.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(0);
    // Tempo para um deslize indevido aparecer.
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => scrollY)).toBe(before);
  });

  test("com movimento reduzido a rolagem é a nativa", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    // Passa do prazo em que o motor ligaria (load + navegador livre, até 1,5 s).
    await page.waitForTimeout(2000);
    await expect(page.locator("html.motion-on")).toHaveCount(0);
    await expect(page.locator(".lenis")).toHaveCount(0);
  });
});

test.describe("capítulos presos", () => {
  test.use({ isMobile: false, hasTouch: false });

  const spacers = (page: Page) => page.locator(".pin-spacer");

  // Opacidade somada (própria e dos pais) de cada texto dos capítulos.
  const faded = (page: Page) =>
    page.locator("[data-chapter]").evaluateAll((sections) =>
      sections.flatMap((section) =>
        [section, ...section.querySelectorAll("*")].flatMap((el) => {
          const own = [...el.childNodes].some(
            (n) => n.nodeType === 3 && n.textContent?.trim(),
          );
          let opacity = 1;
          for (let node: Element | null = el; node; node = node.parentElement) {
            opacity *= Number(getComputedStyle(node).opacity);
          }
          return own && opacity < 1 ? [el.textContent?.trim()] : [];
        }),
      ),
    );

  async function jumpTo(page: Page, selector: string, offset = 0) {
    await page.evaluate(
      ([sel, extra]) => {
        window.__motion!.lenis!.resize();
        const el = document.querySelector(sel as string)!;
        const top = el.getBoundingClientRect().top + scrollY;
        window.__motion!.lenis!.scrollTo(top + (extra as number), {
          immediate: true,
          force: true,
        });
      },
      [selector, offset],
    );
  }

  test.describe("1280 x 800", () => {
    test.use({
      reducedMotion: "no-preference",
      viewport: { width: 1280, height: 800 },
    });

    test("os princípios e a frase acendem presos, sem nunca sumir", async ({
      page,
    }) => {
      await openWithEngine(page);
      for (const [pin, item] of [
        ["principles", "h3"],
        ["manifesto", ".manifesto-word"],
      ] as const) {
        const last = page.locator(`[data-pin="${pin}"] ${item}`).last();
        const spacer = `.pin-spacer:has(> [data-pin="${pin}"])`;
        await jumpTo(page, spacer, -400);
        // Piso dos capítulos rubi, legível antes de acender (WCAG 1.4.3).
        await expect(last).toHaveCSS("opacity", "0.7");
        await expect(page.locator("html")).toHaveAttribute(
          "data-chapter-now",
          "accent",
        );
        const { violations } = await new AxeBuilder({ page })
          .include(`[data-pin="${pin}"]`)
          .withRules(["color-contrast"])
          .analyze();
        expect(violations).toEqual([]);
        await jumpTo(page, spacer, 1600);
        await expect(last).toHaveCSS("opacity", "1");
      }
    });

    test("o contador termina no valor do HTML", async ({ page }) => {
      await openWithEngine(page);
      const numbers = page.locator("#numeros [data-count]");
      const values = await numbers.evaluateAll((els) =>
        els.map((el) => (el as HTMLElement).dataset["count"]!),
      );
      await jumpTo(page, "#numeros");
      // Conta a partir de zero: em algum momento o texto é outro.
      await expect(numbers.first()).not.toHaveText(values[0]!);
      await expect(numbers).toHaveText(values);
      for (const [i, value] of values.entries()) {
        await expect(numbers.nth(i)).toHaveAttribute("aria-label", value);
      }
    });

    test("tela baixa solta o que não cabe e prende de novo depois", async ({
      page,
    }) => {
      await openWithEngine(page);
      await expect(spacers(page)).toHaveCount(3);
      await page.setViewportSize({ width: 1280, height: 520 });
      await expect(
        page.locator('.pin-spacer > [data-pin="lumina"]'),
      ).toHaveCount(0);
      await page.setViewportSize({ width: 1280, height: 800 });
      await expect(spacers(page)).toHaveCount(3);
    });

    test("ligar o movimento reduzido solta tudo", async ({ page }) => {
      await openWithEngine(page);
      await expect(spacers(page)).toHaveCount(3);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await expect(spacers(page)).toHaveCount(0);
      expect(await faded(page)).toEqual([]);
      // O revert deixa o atributo vazio.
      for (const el of await page.locator("[data-strip], [data-giant]").all()) {
        await expect(el).toHaveCSS("transform", "none");
      }
    });

    test("página aberta com #stack para na seção, depois das presas", async ({
      page,
    }) => {
      await openWithEngine(page, "/#stack");
      await expect(page.locator("#stack")).toBeFocused();
      await expect
        .poll(() => gapBelowHeader(page, "#stack"))
        // scroll-mt-6 da seção.
        .toBeLessThanOrEqual(28);
    });
  });

  test.describe("celular (375 x 812)", () => {
    test.use({
      reducedMotion: "no-preference",
      viewport: { width: 375, height: 812 },
    });

    test("nada fica preso", async ({ page }) => {
      await openWithEngine(page);
      await expect(page.locator('[data-pin="lumina"]')).toHaveCount(1);
      await expect(spacers(page)).toHaveCount(0);
    });
  });

  test.describe("movimento reduzido", () => {
    test.use({
      reducedMotion: "reduce",
      viewport: { width: 1280, height: 800 },
    });

    test("nenhuma seção presa e todo texto com opacidade 1", async ({
      page,
    }) => {
      await page.goto("/");
      // Passa do prazo em que o motor ligaria.
      await page.waitForTimeout(2000);
      await expect(spacers(page)).toHaveCount(0);
      expect(await faded(page)).toEqual([]);
    });
  });
});

// Recarregar no meio da home: as seções presas só entram quando o chunk chega, acima de
// onde o visitante estava, e ele precisa continuar no mesmo capítulo.
test.describe("recarregar no meio da home", () => {
  test.use({
    reducedMotion: "no-preference",
    isMobile: false,
    hasTouch: false,
    viewport: { width: 1280, height: 800 },
  });

  // Capítulo sob o cabeçalho e onde o topo dele está na janela.
  const reading = (page: Page) =>
    page.evaluate(() => {
      const line =
        (document.querySelector<HTMLElement>("body > header")?.offsetHeight ??
          0) + 1;
      const list = [
        ...document.querySelectorAll<HTMLElement>("[data-chapter]"),
      ];
      const el = list
        .filter((s) => s.getBoundingClientRect().top <= line)
        .at(-1);
      return {
        chapter: el?.dataset["chapter"],
        top: Math.round(el?.getBoundingClientRect().top ?? 0),
      };
    });

  async function ready(page: Page) {
    await expect(page.locator("html")).toHaveClass(/\bmotion-on\b/);
    // Sem placa de vídeo o carrossel vira lista logo depois do load e a página encolhe.
    if (await drawsBySoftware(page)) {
      await expect(page.locator("[data-carousel]")).toHaveAttribute(
        "data-carousel-flat",
        "",
      );
    }
  }

  // Um capítulo depois das seções presas e um que é ele mesmo preso.
  for (const chapter of ["surface-2", "ink"]) {
    test(`volta ao mesmo lugar do capítulo ${chapter}`, async ({ page }) => {
      await page.goto("/");
      await ready(page);
      await page.evaluate((name) => {
        window.__motion!.lenis!.resize();
        const el = document.querySelector(`[data-chapter=${name}]`)!;
        window.__motion!.lenis!.scrollTo(
          el.getBoundingClientRect().top + scrollY + 100,
          { immediate: true, force: true },
        );
      }, chapter);
      await expect
        .poll(async () => (await reading(page)).chapter)
        .toBe(chapter);
      const before = await reading(page);

      for (let i = 0; i < 2; i++) {
        await page.reload();
        await ready(page);
        await expect
          .poll(async () => {
            const now = await reading(page);
            return (
              now.chapter === before.chapter &&
              Math.abs(now.top - before.top) <= 20
            );
          })
          .toBe(true);
      }
    });
  }
});

// Zoom de 400% (1280 × 800 vira 320 × 200): o cabeçalho preso cobriria meia tela.
test.describe("janela muito baixa", () => {
  test.use({ viewport: { width: 320, height: 200 } });

  test("o cabeçalho rola junto com a página", async ({ page }) => {
    await page.goto("/");
    const header = page.locator("body > header");
    await expect(header).toHaveCSS("position", "static");
    await expect(page.locator("html")).toHaveCSS("scroll-padding-top", "0px");
    await page.evaluate(() => scrollTo({ top: 600, behavior: "instant" }));
    await expect(header).not.toBeInViewport();
  });
});
