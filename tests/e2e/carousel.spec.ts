import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { projectsOf } from "./helpers/projects";

// Projetos da home: a lista em HTML é a base; a cena presa é CSS (data-js, movimento
// normal, altura mínima) e o efeito curvo WebGL liga por cima (src/scripts/carousel).

const HOMES = [
  { path: "/", locale: "pt", base: "/projetos", skip: "Pular projetos" },
  { path: "/en/", locale: "en", base: "/en/projects", skip: "Skip projects" },
] as const;

// Altura da faixa que prende a cena, em relação à tela, medida no navegador.
async function extraHeight(page: Page) {
  return page.evaluate(() => {
    const section = document.querySelector("[data-carousel]")!;
    const pin = section.querySelector("[data-carousel-pin]")!;
    return (
      section.getBoundingClientRect().height -
      pin.getBoundingClientRect().height
    );
  });
}

for (const { path, locale, base, skip } of HOMES) {
  const projects = projectsOf(locale);

  test.describe(`${path} sem JavaScript`, () => {
    test.use({ javaScriptEnabled: false });

    test("todos os projetos estão na lista, na ordem, com estudo de caso", async ({
      page,
    }) => {
      await page.goto(path);
      const items = page.locator("[data-carousel-item]");
      await expect(items).toHaveCount(projects.length);
      await expect(items.locator("h3")).toHaveText(
        projects.map((p) => p.title),
      );
      for (const [index, project] of projects.entries()) {
        await expect(
          items.nth(index).locator(`a[href="${base}/${project.slug}"]`),
        ).toHaveCount(1);
      }
      expect(await extraHeight(page)).toBe(0);
      await expect(page.locator("[data-carousel-controls]")).toBeHidden();
      await expect(page.locator("[data-carousel-canvas]")).toBeHidden();
    });
  });

  test(`${path} com movimento reduzido não ganha faixa extra`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    expect(await extraHeight(page)).toBe(0);
    await expect(page.locator("[data-carousel-pin]")).toHaveCSS(
      "position",
      "relative",
    );
  });

  test(`${path} com movimento normal: a cena fica presa, com a distância do CSS`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(path);
    const steps = projects.length - 1;
    // Cada passo 55svh, no máximo 300svh com 27svh de folga no fim.
    const expected = Math.min(steps * 0.55 + 0.27, 3) * 800;
    expect(Math.abs((await extraHeight(page)) - expected)).toBeLessThan(2);
    await expect(page.locator("[data-carousel-pin]")).toHaveCSS(
      "position",
      "sticky",
    );
  });

  test(`${path} tela baixa (celular deitado) não prende`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width: 800, height: 420 });
    await page.goto(path);
    expect(await extraHeight(page)).toBe(0);
  });

  test(`${path} um e dois projetos: condição de altura da cena`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(path);
    // Sem criar conteúdo no site: o DOM do build é reduzido só dentro do teste.
    const reduce = (count: number) =>
      page.evaluate((n) => {
        const section = document.querySelector<HTMLElement>("[data-carousel]")!;
        section.dataset["count"] = String(n);
        const track = section.querySelector("[data-carousel-track]")!;
        track.replaceChildren(
          ...Array.from({ length: Math.max(n - 1, 0) }, () =>
            document.createElement("span"),
          ),
        );
      }, count);
    await reduce(1);
    expect(await extraHeight(page)).toBe(0);
    await reduce(2);
    expect(Math.abs((await extraHeight(page)) - 0.82 * 800)).toBeLessThan(2);
  });

  test(`${path} "${skip}" leva o foco para depois da seção`, async ({
    page,
  }) => {
    await page.goto(path);
    const link = page.getByRole("link", { name: skip });
    await link.focus();
    await expect(link).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.locator("#depois-dos-projetos")).toBeFocused();
    const after = await page.evaluate(() => {
      const section = document.querySelector("#projetos")!;
      const target = document.querySelector("#depois-dos-projetos")!;
      return Boolean(
        section.compareDocumentPosition(target) &
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    });
    expect(after).toBe(true);
  });

  test(`${path} a lista rolável tem nome e foco no teclado`, async ({
    page,
  }) => {
    await page.goto(path);
    const list = page.locator("[data-carousel-list]");
    await expect(list).toHaveAttribute("tabindex", "0");
    await expect(list).toHaveAttribute("aria-label", /.+/);
  });

  test(`${path} axe sem violações sérias na seção`, async ({ page }) => {
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page })
      .include("#projetos")
      .analyze();
    expect(
      violations
        .filter((v) => v.impact === "serious" || v.impact === "critical")
        .map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(" | ")}`),
    ).toEqual([]);
  });
}

test.describe("em 360 px", () => {
  test.use({ viewport: { width: 360, height: 800 } });

  for (const { path } of HOMES) {
    test(`${path} a página não rola na horizontal`, async ({ page }) => {
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});

// A cena presa mostra a lista inteira dentro de 100svh, sem cortar botão nem texto.
const SIZES = [
  [360, 640],
  [412, 915],
  [768, 1024],
  [1024, 600],
  [1280, 720],
  [1366, 768],
  [1920, 1080],
  [800, 540],
] as const;

for (const [width, height] of SIZES) {
  for (const { path } of HOMES) {
    test(`${path} cabe em ${width} × ${height} presa`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.setViewportSize({ width, height });
      await page.goto(path);
      const result = await page.evaluate(() => {
        const pin = document
          .querySelector("[data-carousel-pin]")!
          .getBoundingClientRect();
        const list = document.querySelector<HTMLElement>(
          "[data-carousel-list]",
        )!;
        const first = document
          .querySelector("[data-carousel-item]")!
          .getBoundingClientRect();
        const parts = [
          ...document.querySelectorAll(
            "[data-carousel-item]:first-child .work-name, [data-carousel-item]:first-child .work-summary, [data-carousel-item]:first-child a",
          ),
          document.querySelector(".work-all")!,
        ].map((el) => el.getBoundingClientRect());
        return {
          pinHeight: pin.height,
          viewport: innerHeight,
          // Texto e botões do primeiro projeto, dentro da cena e da lista.
          cutOff: parts.filter((r) => r.bottom > pin.bottom + 0.5).length,
          listScrollsVertically: list.scrollHeight > list.clientHeight + 1,
          itemTall: first.bottom > pin.bottom + 0.5,
        };
      });
      expect(result.pinHeight).toBe(result.viewport);
      expect(result.cutOff).toBe(0);
      expect(result.listScrollsVertically).toBe(false);
      expect(result.itemTall).toBe(false);
    });
  }
}

// ---------------------------------------------------------------------------------------
// A cena curva (src/scripts/carousel). Sem placa de vídeo no CI o WebGL roda por software,
// e o efeito liga do mesmo jeito. Esperas sempre por condição, nunca por tempo fixo.

const PT = HOMES[0];
const projectsPt = projectsOf("pt");

const frames = (page: Page, n = 2) =>
  page.evaluate(async (count) => {
    for (let i = 0; i < count; i++) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
  }, n);

// Erros de página e violações de CSP vistos desde a abertura.
function watch(page: Page) {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      /content security policy|refused to/i.test(message.text())
    ) {
      problems.push(`csp: ${message.text()}`);
    }
  });
  return problems;
}

async function openScene(page: Page, path: string = PT.path) {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(path);
  await expect(page.locator("[data-carousel]")).toHaveAttribute(
    "data-carousel-state",
    "on",
  );
}

// Leva a seção para o topo da tela (cena presa no primeiro projeto).
const toSectionTop = (page: Page) =>
  page.evaluate(() => {
    const section = document.querySelector<HTMLElement>("#projetos")!;
    scrollTo(0, section.getBoundingClientRect().top + scrollY);
  });

const currentIndex = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("[data-carousel-item]")].findIndex((li) =>
      li.hasAttribute("data-current"),
    ),
  );

const currentTitle = (page: Page) =>
  page.locator("[data-carousel-item][data-current] h3").innerText();

// Medidas da cena em px de página (o script as grava em --cw, --ch e --ct).
const sceneBox = (page: Page) =>
  page.evaluate(() => {
    const section = document.querySelector<HTMLElement>("#projetos")!;
    const read = (name: string) =>
      parseFloat(section.style.getPropertyValue(name));
    const pin = document
      .querySelector("[data-carousel-pin]")!
      .getBoundingClientRect();
    return {
      cw: read("--cw"),
      ch: read("--ch"),
      ct: read("--ct"),
      left: pin.left,
      top: pin.top,
      width: pin.width,
    };
  });

// Tira capturas até duas seguidas saírem iguais: a mola assentou.
async function settled(page: Page) {
  let previous: Buffer = Buffer.alloc(0);
  const box = await sceneBox(page);
  const clip = {
    x: Math.round(box.left + box.width / 2 - box.cw / 2),
    y: Math.round(box.top + box.ct),
    width: Math.round(box.cw),
    height: Math.round(box.ch),
  };
  await expect
    .poll(
      async () => {
        const shot = await page.screenshot({ clip });
        const same = shot.equals(previous);
        previous = shot;
        return same;
      },
      { timeout: 45_000 },
    )
    .toBe(true);
}

async function pixels(
  page: Page,
  region: { x: number; y: number; width: number; height: number },
) {
  const shot = await page.screenshot({
    clip: {
      x: Math.round(region.x),
      y: Math.round(region.y),
      width: Math.max(1, Math.round(region.width)),
      height: Math.max(1, Math.round(region.height)),
    },
  });
  const { data, info } = await sharp(shot)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

const near = (a: number[], b: number[], tolerance = 10) =>
  a.every((value, i) => Math.abs(value - (b[i] ?? 0)) <= tolerance);
// Rubi #D00C50.
const ACCENT = [208, 12, 80];

test.describe("cena curva", () => {
  // Sem placa de vídeo, o celular (resolução 2x) é lento: mais tempo, mesmas esperas.
  test.beforeEach(() => test.slow());

  test("a rolagem passa pelos cinco e solta a página", async ({ page }) => {
    // Sem placa de vídeo cada quadro custa caro: são umas vinte rodadas de rolagem.
    test.setTimeout(180_000);
    const problems = watch(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await openScene(page);
    await toSectionTop(page);
    await page.mouse.move(640, 400);
    const seen: string[] = [];
    const contact = page.locator("#contact-title");
    for (let i = 0; i < 80; i++) {
      if (await contact.isVisible().then((v) => v && inViewport(page))) break;
      const before = await page.evaluate(() => scrollY);
      await page.mouse.wheel(0, 100);
      await page.waitForFunction((y) => scrollY !== y, before);
      await frames(page);
      const title = await currentTitle(page);
      if (seen.at(-1) !== title) seen.push(title);
    }
    expect(seen).toEqual(projectsPt.map((p) => p.title));
    await expect(contact).toBeInViewport();
    expect(problems).toEqual([]);
  });

  test("setas dão a volta nas pontas e acompanham a rolagem", async ({
    page,
  }) => {
    await openScene(page);
    await toSectionTop(page);
    await expect.poll(() => currentIndex(page)).toBe(0);
    const total = projectsPt.length;
    // Só o atual na vista e os outros inertes.
    await expect(page.locator("[data-carousel-item][inert]")).toHaveCount(
      total - 1,
    );
    await page.getByRole("button", { name: "Projeto anterior" }).click();
    await expect.poll(() => currentIndex(page)).toBe(total - 1);
    await expect(page.locator("[data-carousel-live]")).toContainText(
      `${total} de ${total}`,
    );
    // Rolar 1 px a partir da parada não troca o projeto.
    const target = await page.evaluate(() => scrollY);
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(target);
    await page.evaluate(() => scrollBy(0, 1));
    await frames(page, 3);
    expect(await currentIndex(page)).toBe(total - 1);
    await page.getByRole("button", { name: "Próximo projeto" }).click();
    await expect.poll(() => currentIndex(page)).toBe(0);
  });

  test("setas do teclado, arrasto e clique no vizinho trocam o projeto", async ({
    page,
  }) => {
    await openScene(page);
    await toSectionTop(page);
    const list = page.locator("[data-carousel-list]");
    await list.focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => currentIndex(page)).toBe(1);
    await page.keyboard.press("ArrowLeft");
    await expect.poll(() => currentIndex(page)).toBe(0);

    const box = await sceneBox(page);
    const x = box.left + box.width / 2;
    const y = box.top + box.ct + box.ch / 2;
    // Arrasto para a esquerda: avança (o impulso do arrasto pode pular um a mais).
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - box.cw * 0.6, y, { steps: 6 });
    await page.mouse.up();
    await expect.poll(() => currentIndex(page)).not.toBe(0);
    const total = projectsPt.length;
    const dragged = await currentIndex(page);
    // Clique no vizinho da direita: próximo.
    await page.mouse.click(x + box.cw / 2 + 12, y);
    await expect.poll(() => currentIndex(page)).toBe((dragged + 1) % total);
    // Clique no vizinho da esquerda: anterior.
    await page.mouse.click(x - box.cw / 2 - 12, y);
    await expect.poll(() => currentIndex(page)).toBe(dragged);
  });

  test("clique no projeto do centro abre o estudo de caso", async ({
    page,
  }) => {
    await openScene(page);
    await toSectionTop(page);
    const box = await sceneBox(page);
    await page.mouse.click(
      box.left + box.width / 2,
      box.top + box.ct + box.ch / 2,
    );
    await expect(page).toHaveURL(
      new RegExp(`${PT.base}/${projectsPt[0]!.slug}$`),
    );
  });

  test("recarregar no meio mantém o projeto da rolagem", async ({ page }) => {
    await openScene(page);
    await toSectionTop(page);
    const list = page.locator("[data-carousel-list]");
    await list.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => currentIndex(page)).toBe(2);
    const before = await currentTitle(page);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(300);
    await page.reload();
    await expect(page.locator("[data-carousel]")).toHaveAttribute(
      "data-carousel-state",
      "on",
    );
    expect(await currentTitle(page)).toBe(before);
  });

  test("Tab só alcança os links do projeto atual", async ({ page }) => {
    await openScene(page);
    await toSectionTop(page);
    await page.locator(".work-skip").focus();
    const startY = await page.evaluate(() => scrollY);
    for (let i = 0; i < 14; i++) {
      await page.keyboard.press("Tab");
      const state = await page.evaluate(() => {
        const active = document.activeElement;
        const inside = !!active?.closest("#projetos");
        const item = active?.closest("[data-carousel-item]");
        return {
          inside,
          badItem: !!item && !item.hasAttribute("data-current"),
          y: scrollY,
        };
      });
      if (!state.inside) break;
      expect(state.badItem).toBe(false);
      expect(Math.abs(state.y - startY)).toBeLessThanOrEqual(1);
    }
  });

  test("mudar o tamanho da janela mantém o projeto", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openScene(page);
    await toSectionTop(page);
    await page.locator("[data-carousel-list]").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => currentIndex(page)).toBe(2);
    const widthBefore = (await sceneBox(page)).cw;
    await page.setViewportSize({ width: 800, height: 1280 });
    await expect
      .poll(async () => (await sceneBox(page)).cw)
      .not.toBe(widthBefore);
    await frames(page, 4);
    expect(await currentIndex(page)).toBe(2);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect.poll(async () => (await sceneBox(page)).cw).toBe(widthBefore);
    await frames(page, 4);
    expect(await currentIndex(page)).toBe(2);
  });

  test("capa que não baixa vira capa com o nome", async ({ page }) => {
    const problems = watch(page);
    await page.route(/\/_astro\/.*cover.*\.(webp|avif|png|jpe?g)/, (route) =>
      route.abort(),
    );
    await page.setViewportSize({ width: 1280, height: 800 });
    await openScene(page);
    await toSectionTop(page);
    await settled(page);
    const box = await sceneBox(page);
    // Canto de cima à direita da capa: longe do texto, só rubi.
    const area = await pixels(page, {
      x: box.left + box.width / 2 + box.cw * 0.42,
      y: box.top + box.ct + box.ch * 0.22,
      width: 8,
      height: 8,
    });
    expect(near([area.data[0]!, area.data[1]!, area.data[2]!], ACCENT)).toBe(
      true,
    );
    expect(problems).toEqual([]);
  });

  test.describe("título longo", () => {
    test("cabe na capa: nada na última coluna de 40 px", async ({ page }) => {
      await page.addInitScript(() => {
        document.addEventListener("DOMContentLoaded", () => {
          const art = document.querySelector<HTMLElement>(
            "[data-carousel-item][data-art]",
          );
          if (art) {
            art.dataset["title"] =
              "Sistema Integrado de Acompanhamento Escolar";
          }
        });
      });
      await page.setViewportSize({ width: 1280, height: 800 });
      await openScene(page);
      await toSectionTop(page);
      const index = await page.evaluate(() =>
        [...document.querySelectorAll("[data-carousel-item]")].findIndex((li) =>
          li.hasAttribute("data-art"),
        ),
      );
      await page.locator("[data-carousel-list]").focus();
      for (let i = 0; i < index; i++) await page.keyboard.press("ArrowRight");
      await expect.poll(() => currentIndex(page)).toBe(index);
      await settled(page);
      const box = await sceneBox(page);
      const right = box.left + box.width / 2 + box.cw / 2;
      // 40 px de 1440 na capa; lê de 3 a 12 px para dentro da borda direita.
      const strip = await pixels(page, {
        x: right - 12,
        y: box.top + box.ct + 6,
        width: 9,
        height: box.ch - 12,
      });
      let off = 0;
      for (let i = 0; i < strip.data.length; i += 3) {
        const rgb = [strip.data[i]!, strip.data[i + 1]!, strip.data[i + 2]!];
        if (!near(rgb, ACCENT, 14)) off++;
      }
      expect(off).toBe(0);
    });
  });

  test("movimento reduzido troca sem deslizar e sem prender", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(PT.path);
    await expect(page.locator("[data-carousel]")).toHaveAttribute(
      "data-carousel-state",
      "on",
    );
    expect(await extraHeight(page)).toBe(0);
    await expect(page.locator("[data-carousel-pin]")).toHaveCSS(
      "position",
      "relative",
    );
    await page.locator("[data-carousel-pin]").scrollIntoViewIfNeeded();
    await settled(page);
    const y = await page.evaluate(() => scrollY);
    await page.getByRole("button", { name: "Próximo projeto" }).click();
    await expect.poll(() => currentIndex(page)).toBe(1);
    await frames(page, 3);
    const first = await page.screenshot();
    await settled(page);
    const last = await page.screenshot();
    // Já estava no lugar na primeira captura: nada deslizou.
    expect(first.equals(last)).toBe(true);
    expect(await page.evaluate(() => scrollY)).toBe(y);
  });

  test("a faixa não passa de 300svh e o passo é a altura do span", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        const section = document.querySelector<HTMLElement>("#projetos")!;
        const list = section.querySelector("[data-carousel-list]")!;
        const track = section.querySelector("[data-carousel-track]")!;
        const last = list.lastElementChild!;
        for (let i = 0; i < 4; i++) {
          list.append(last.cloneNode(true));
          track.append(document.createElement("span"));
        }
        section.dataset["count"] = String(list.children.length);
      });
    });
    await page.setViewportSize({ width: 1280, height: 800 });
    await openScene(page);
    const info = await page.evaluate(() => {
      const section = document.querySelector<HTMLElement>("#projetos")!;
      const pin = section.querySelector("[data-carousel-pin]")!;
      const spans = [...section.querySelectorAll("[data-carousel-track] span")];
      return {
        extra:
          section.getBoundingClientRect().height -
          pin.getBoundingClientRect().height,
        step: spans[0]!.getBoundingClientRect().height,
        spans: spans.length,
        count: section.querySelectorAll("[data-carousel-item]").length,
      };
    });
    expect(info.count).toBe(9);
    expect(info.spans).toBe(8);
    expect(Math.abs(info.extra - 3 * 800)).toBeLessThan(2);
    // O teto encolhe o passo: bem menos que os 55svh de quando cabe.
    expect(info.step).toBeLessThan(0.55 * 800 - 20);
    for (const index of [0, 3, 5, 8]) {
      await page.evaluate(
        ({ index, step }) => {
          const section = document.querySelector<HTMLElement>("#projetos")!;
          const top = section.getBoundingClientRect().top + scrollY;
          scrollTo(0, top + step * (index + 0.25));
        },
        { index, step: info.step },
      );
      await expect.poll(() => currentIndex(page)).toBe(index);
    }
  });
});

function inViewport(page: Page) {
  return page.evaluate(() => {
    const rect = document
      .querySelector("#contact-title")!
      .getBoundingClientRect();
    return rect.top < innerHeight && rect.bottom > 0;
  });
}

// ---------------------------------------------------------------------------------------
// Falhas: nunca deixar a tela presa à toa.

for (const { path, locale } of HOMES) {
  test.describe(`${path} sem efeito possível`, () => {
    test(`JS ligado sem WebGL: faixa zero (${locale})`, async ({ page }) => {
      await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (
          this: HTMLCanvasElement,
          kind: string,
          ...rest: unknown[]
        ) {
          if (kind === "webgl2" || kind === "webgl") return null;
          return (
            original as (this: HTMLCanvasElement, ...a: unknown[]) => unknown
          ).call(this, kind, ...rest);
        } as typeof original;
      });
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(path);
      const section = page.locator("[data-carousel]");
      await expect(section).toHaveAttribute("data-carousel-flat", "");
      expect(await extraHeight(page)).toBe(0);
      await expect(section).not.toHaveAttribute("data-carousel-state", "on");
      const links = section.locator("a.work-button-main");
      await expect(links).toHaveCount(projectsOf(locale).length);
      await links.first().click();
      await expect(page).toHaveURL(
        new RegExp(`${HOMES.find((h) => h.locale === locale)!.base}/`),
      );
    });

    test(`download do carrossel falha: faixa zero (${locale})`, async ({
      page,
    }) => {
      await page.route(/\/_astro\/carousel\..*\.js/, (route) => route.abort());
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(path);
      await page.evaluate(() =>
        document.querySelector("#projetos")!.scrollIntoView(),
      );
      const section = page.locator("[data-carousel]");
      await expect(section).toHaveAttribute("data-carousel-flat", "");
      expect(await extraHeight(page)).toBe(0);
      await expect(section.locator("[data-carousel-item]")).toHaveCount(
        projectsOf(locale).length,
      );
    });
  });
}

test.describe("tirar a faixa não faz a página pular", () => {
  test("quem já passou da seção continua vendo o mesmo lugar", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openScene(page);
    await page.locator("#contact-title").scrollIntoViewIfNeeded();
    const before = await page.evaluate(
      () =>
        document.querySelector("#contact-title")!.getBoundingClientRect().top,
    );
    await page.evaluate(() =>
      document
        .querySelector("#projetos")!
        .dispatchEvent(new CustomEvent("carousel:fail")),
    );
    await expect(page.locator("[data-carousel]")).toHaveAttribute(
      "data-carousel-flat",
      "",
    );
    await frames(page, 3);
    const after = await page.evaluate(
      () =>
        document.querySelector("#contact-title")!.getBoundingClientRect().top,
    );
    expect(Math.abs(after - before)).toBeLessThanOrEqual(1);
  });

  test("quem está dentro da cena vê a lista no topo", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openScene(page);
    await toSectionTop(page);
    await page.mouse.wheel(0, 600);
    await expect.poll(() => currentIndex(page)).toBeGreaterThan(0);
    await page.evaluate(() =>
      document
        .querySelector("#projetos")!
        .dispatchEvent(new CustomEvent("carousel:fail")),
    );
    await expect(page.locator("[data-carousel]")).toHaveAttribute(
      "data-carousel-flat",
      "",
    );
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            document.querySelector("#projetos")!.getBoundingClientRect().top,
        ),
      )
      .toBeGreaterThanOrEqual(-1);
  });
});

test.describe("placa de vídeo", () => {
  const lose = (page: Page, restore: boolean) =>
    page.evaluate(async (andRestore) => {
      const canvas = document.querySelector<HTMLCanvasElement>(
        "[data-carousel-canvas]",
      )!;
      const ext = canvas
        .getContext("webgl2")!
        .getExtension("WEBGL_lose_context")!;
      ext.loseContext();
      if (andRestore) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        ext.restoreContext();
      }
    }, restore);

  test("perdida e devolvida: volta a desenhar", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openScene(page);
    await toSectionTop(page);
    await settled(page);
    const box = await sceneBox(page);
    const spot = {
      x: box.left + box.width / 2,
      y: box.top + box.ct + box.ch * 0.3,
      width: 4,
      height: 4,
    };
    const painted = async () => {
      const { data } = await pixels(page, spot);
      return !(data[0]! > 245 && data[1]! > 245 && data[2]! > 245);
    };
    expect(await painted()).toBe(true);
    await lose(page, true);
    await expect.poll(painted).toBe(true);
    await expect(page.locator("[data-carousel]")).toHaveAttribute(
      "data-carousel-state",
      "on",
    );
    await expect(page.locator("[data-carousel]")).not.toHaveAttribute(
      "data-carousel-flat",
      "",
    );
  });

  test("perdida sem devolução em 2 s: cai na lista", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openScene(page);
    await lose(page, false);
    await expect(page.locator("[data-carousel]")).toHaveAttribute(
      "data-carousel-flat",
      "",
      { timeout: 8000 },
    );
    expect(await extraHeight(page)).toBe(0);
  });
});

test("o botão próximo fica no mesmo lugar nos cinco projetos", async ({
  page,
}) => {
  await openScene(page);
  await toSectionTop(page);
  const next = page.getByRole("button", { name: "Próximo projeto" });
  const boxes: { x: number; y: number }[] = [];
  for (let i = 0; i < projectsPt.length; i++) {
    await expect.poll(() => currentIndex(page)).toBe(i);
    const box = (await next.boundingBox())!;
    boxes.push({ x: box.x, y: box.y });
    await next.click();
  }
  for (const box of boxes) expect(box).toEqual(boxes[0]);
});
