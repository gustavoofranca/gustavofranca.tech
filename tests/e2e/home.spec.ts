import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { expectExpectedLabel } from "./helpers/period";
import { projectsOf } from "./helpers/projects";

// O navegador do teste desenha WebGL por software: nele o rubi é sempre a imagem parada,
// como em quem não tem placa de vídeo. O 3D em si é conferido à mão, com placa de verdade.

const HOMES = [
  { path: "/", locale: "pt" },
  { path: "/en/", locale: "en" },
] as const;

const hero = (page: Page) => page.locator("[data-chapter]").first();

for (const { path, locale } of HOMES) {
  const pt = locale === "pt";

  test(`home ${path}: um h1 com o nome e dois botões`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      /^\s*Gustavo\s+França\s*$/,
    );
    await expect(
      hero(page).getByRole("link", {
        name: pt ? "Ver projetos" : "View projects",
      }),
    ).toHaveAttribute("href", "#projetos");
    // Sem o PDF do CV em public/, o segundo botão leva ao contato.
    await expect(
      hero(page).getByRole("link", {
        name: pt ? "Falar comigo" : "Get in touch",
      }),
    ).toHaveAttribute("href", pt ? "/contato" : "/en/contact");
    await expect(
      page.getByRole("link", { name: /baixar cv|download cv/i }),
    ).toHaveCount(0);
  });

  test(`home ${path}: capítulos na ordem, cada um no seu chão`, async ({
    page,
  }) => {
    await page.goto(path);
    const chapters = await page.locator("[data-chapter]").evaluateAll((all) =>
      all.map((chapter) => {
        const ground = chapter.querySelector("[data-ground]")!;
        return {
          title: chapter.getAttribute("aria-labelledby"),
          name: chapter.getAttribute("data-chapter"),
          color: getComputedStyle(ground).backgroundColor,
        };
      }),
    );
    expect(chapters.map(({ title, name }) => [title, name])).toEqual([
      ["hero-title", "paper"],
      ["about-title", "ink"],
      ["projects-title", "paper"],
      ["story-title", "surface"],
      ["stack-title", "ruby"],
      ["path-title", "surface"],
      ["contact-title", "ink"],
    ]);
    const colorOf = (name: string) =>
      chapters.find((chapter) => chapter.name === name)!.color;
    expect(colorOf("paper")).toBe("rgb(255, 255, 255)");
    expect(colorOf("ink")).toBe("rgb(0, 0, 0)");
    expect(colorOf("ruby")).toBe("rgb(208, 12, 80)");
    // Todo capítulo é uma região com nome para o leitor de tela.
    for (const { title } of chapters) {
      await expect(page.locator(`#${title}`)).toHaveText(/\S/);
    }
  });

  test(`home ${path}: todos os projetos do conteúdo, na ordem`, async ({
    page,
  }) => {
    await page.goto(path);
    const section = page.locator("#projetos");
    const projects = projectsOf(locale);
    await expect(section.getByRole("article")).toHaveCount(projects.length);
    for (const { slug, title } of projects) {
      const article = section.getByRole("article", { name: title });
      await expect(article).toHaveCount(1);
      const base = pt ? "/projetos" : "/en/projects";
      await expect(
        article.locator(`a[href="${base}/${slug}"]`).last(),
      ).toBeVisible();
    }
    await expect(
      section.getByRole("link", {
        name: pt ? "Todos os projetos" : "All projects",
      }),
    ).toHaveAttribute("href", pt ? "/projetos" : "/en/projects");
  });

  test(`home ${path}: término futuro da graduação é marcado como previsão`, async ({
    page,
  }) => {
    await page.goto(path);
    await expectExpectedLabel(
      page
        .locator("main li")
        .filter({ hasText: "Centro Universitário Campo Real" }),
      pt ? "(previsão)" : "(expected)",
    );
  });

  test(`home ${path}: um e-mail só, no contato, e nada de rascunho à vista`, async ({
    page,
  }) => {
    await page.goto(path);
    const mail = page.locator('main a[href^="mailto:"]');
    await expect(mail).toHaveCount(1);
    await expect(
      page.locator('[aria-labelledby="contact-title"] a[href^="mailto:"]'),
    ).toHaveCount(1);
    await expect(page.locator("main")).not.toContainText("TODO(gustavo)");
    for (const heading of await page.getByRole("heading").allTextContents()) {
      expect(heading).not.toContain("//");
    }
  });

  test(`home ${path}: axe sem violações sérias`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(
      violations
        .filter(({ impact }) => impact === "serious" || impact === "critical")
        .map(({ id, nodes }) => [id, nodes.map(({ target }) => target)]),
    ).toEqual([]);
  });

  test(`home ${path}: sem rolagem horizontal em 360 px`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto(path);
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    ).toBe(0);
  });
}

test("no fim, o boneco parado acena até o 3D ligar", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const hello = page.locator("[data-figure] img");
  await hello.scrollIntoViewIfNeeded();
  await expect(hello).toBeVisible();
  await expect
    .poll(() => hello.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
});

test("os ícones da aba e do celular existem", async ({ page, request }) => {
  await page.goto("/");
  const icons = await page
    .locator('link[rel="icon"], link[rel="apple-touch-icon"]')
    .evaluateAll((all) => all.map((one) => (one as HTMLLinkElement).href));
  expect(icons).toHaveLength(3);
  for (const icon of icons) expect((await request.get(icon)).ok()).toBe(true);
});

// As letras do nome inteiras dentro da janela, da largura mais estreita à mais larga.
async function expectNameInside(page: Page, width: number) {
  const words = page.locator("#hero-title > span");
  await expect(words).toHaveText(["Gustavo", "França"]);
  for (const word of await words.all()) {
    const box = (await word.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.height).toBeGreaterThan(0);
  }
}

for (const width of [360, 768, 1280, 1920]) {
  test(`o nome cabe inteiro em ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expectNameInside(page, width);
  });
}

async function expectStillGem(page: Page) {
  const still = hero(page).locator(".gem-still");
  await expect(still).toBeVisible();
  await expect
    .poll(() => still.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await expect(still).toHaveCSS("opacity", "1");
  await expect(page.locator(".gem-canvas")).toHaveCount(0);
}

test.describe("sem JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("o nome, o rubi parado e os projetos já estão na página", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("#hero-title")).toBeVisible();
    await expect(hero(page).locator(".gem-still")).toBeVisible();
    await expect(page.locator("#projetos article")).toHaveCount(
      projectsOf("pt").length,
    );
  });
});

test("com movimento reduzido, o rubi é a imagem parada e o motor nem baixa", async ({
  page,
}) => {
  const engine: string[] = [];
  page.on("request", (request) => {
    if (/\/director\./.test(request.url())) engine.push(request.url());
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "networkidle" });
  await expectStillGem(page);
  expect(engine).toEqual([]);
});

test("sem placa de vídeo, o rubi volta à imagem parada e a página não trava", async ({
  page,
}) => {
  const engine = page.waitForResponse(/\/director\./);
  await page.goto("/");
  await engine;
  await expect(page.locator("html")).not.toHaveClass(/gem-(loading|on)/);
  await expectStillGem(page);
  await expect(page.locator(".gem-wait")).toHaveCount(0);
  // Travada, a página respondia a 2 quadros por segundo.
  const frames = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const start = performance.now();
        let count = 0;
        const tick = () => {
          count += 1;
          if (performance.now() - start < 1000) requestAnimationFrame(tick);
          else resolve(count);
        };
        requestAnimationFrame(tick);
      }),
  );
  expect(frames).toBeGreaterThan(10);
});

test("se o motor do rubi não baixa, a imagem parada fica no lugar", async ({
  page,
}) => {
  await page.route(/\/director\./, (route) => route.abort());
  const failed = page.waitForEvent("requestfailed", {
    predicate: (request) => /\/director\./.test(request.url()),
  });
  await page.goto("/");
  await failed;
  await expect(page.locator("html")).not.toHaveClass(/gem-(loading|on)/);
  await expectStillGem(page);
});
