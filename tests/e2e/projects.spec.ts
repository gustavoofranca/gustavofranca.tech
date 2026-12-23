import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const LIST_PATHS = ["/projetos", "/en/projects"] as const;
const CASE_PATHS = [
  "/projetos/lumina",
  "/en/projects/lumina",
  "/projetos/conexao-metodista",
  "/projetos/checkpoint",
  "/en/projects/prime-edu",
] as const;

// A ilha só responde depois de hidratar (client:visible): o atributo ssr some.
async function waitForFilter(page: Page) {
  await page.getByTestId("project-card").first().scrollIntoViewIfNeeded();
  await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
}

test("lista com 5 cartões e o arquivo acadêmico", async ({ page }) => {
  await page.goto("/projetos");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Projetos");
  await expect(page.getByTestId("project-card")).toHaveCount(5);
  const archive = page.getByRole("region", { name: "arquivo acadêmico" });
  await expect(archive.getByRole("listitem")).toHaveCount(11);
  await expect(
    archive.getByRole("link", { name: "Desafio-museu" }),
  ).toHaveAttribute("href", "https://github.com/gustavoofranca/Desafio-museu");
});

// A capa é o LCP provável do estudo de caso e o destino da transição do cartão: a
// moldura reserva o espaço mesmo com a imagem ainda por chegar (CLS): 16:10, limitada a
// 70svh para a capa não passar de uma tela em monitor largo.
for (const path of ["/projetos/lumina", "/en/projects/lumina"]) {
  test(`${path}: a capa aparece no topo e reserva o espaço sem a imagem`, async ({
    page,
  }) => {
    await page.route(/\.(avif|webp|png)$/, (route) => route.abort());
    await page.goto(path);
    const cover = page.getByTestId("case-cover");
    const box = await cover.boundingBox();
    expect((box?.width ?? 0) / (box?.height ?? 1)).toBeGreaterThanOrEqual(1.55);
    await expect(cover.locator("img")).toHaveAttribute("fetchpriority", "high");
  });
}

// Demo e Código são o que o recrutador procura: ficam antes da capa, na primeira tela.
for (const path of ["/projetos/lumina", "/en/projects/conexao-metodista"]) {
  test(`${path}: os links do projeto vêm antes da capa, na primeira tela`, async ({
    page,
  }) => {
    await page.goto(path);
    const links = page.getByRole("list", {
      name: /^(Links do projeto|Project links)$/,
    });
    await expect(links).toBeInViewport({ ratio: 1 });
    const linksBox = await links.boundingBox();
    const coverBox = await page.getByTestId("case-cover").boundingBox();
    expect(linksBox?.y).toBeLessThan(coverBox?.y ?? 0);
  });
}

// Todo projeto tem capa própria: imagem baixada e texto alternativo no idioma da página.
for (const [base, prefix] of [
  ["/projetos", "Capa do "],
  ["/en/projects", ""],
] as const) {
  for (const slug of ["checkpoint", "restaurant-management", "prime-edu"]) {
    test(`${base}/${slug}: abre com a capa própria`, async ({ page }) => {
      await page.goto(`${base}/${slug}`);
      const image = page.getByTestId("case-cover").locator("img");
      await expect(image).toHaveAttribute(
        "alt",
        prefix ? new RegExp(`^${prefix}`) : / cover: /,
      );
      await expect
        .poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth))
        .toBeGreaterThan(0);
    });
  }
}

test("os cartões da lista carregam data-kind e data-stack do projeto", async ({
  page,
}) => {
  await page.goto("/projetos");
  const prime = page
    .getByTestId("project-card")
    .filter({ hasText: "Prime Edu" });
  await expect(prime).toHaveAttribute("data-kind", "mobile");
  await expect(prime).toHaveAttribute("data-stack", "flutter dart");
  const checkpoint = page
    .getByTestId("project-card")
    .filter({ hasText: "Checkpoint" });
  await expect(checkpoint).toHaveAttribute("data-kind", "api");
  await expect(checkpoint).toHaveAttribute("data-stack", /(^| )nestjs( |$)/);
});

test("lista em inglês tem os mesmos 5 cartões", async ({ page }) => {
  await page.goto("/en/projects");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Projects");
  await expect(page.getByTestId("project-card")).toHaveCount(5);
  await expect(
    page.getByRole("region", { name: "academic archive" }),
  ).toBeVisible();
});

test("o filtro 'Mobile' deixa 1 cartão visível e 'Todos' devolve os 5", async ({
  page,
}) => {
  await page.goto("/projetos");
  await waitForFilter(page);
  const visible = page.getByTestId("project-card").filter({ visible: true });

  await page.getByRole("button", { name: "Mobile" }).click();
  await expect(visible).toHaveCount(1);
  await expect(visible).toContainText("Prime Edu");
  await expect(page.getByRole("button", { name: "Mobile" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("status")).toHaveText("Mostrando 1 de 5");

  await page.getByRole("button", { name: "Todos" }).click();
  await expect(visible).toHaveCount(5);
});

test("filtro por tecnologia combina com o tipo e mostra o estado vazio", async ({
  page,
}) => {
  await page.goto("/en/projects");
  await waitForFilter(page);
  const visible = page.getByTestId("project-card").filter({ visible: true });

  await page.getByLabel("Technology").selectOption({ label: "NestJS" });
  await expect(visible).toHaveCount(1);
  await expect(visible).toContainText("Checkpoint");

  await page.getByRole("button", { name: "Mobile" }).click();
  await expect(visible).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText(
    "No projects match this filter.",
  );
});

test.describe("sem JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("todos os cartões aparecem e o filtro some", async ({ page }) => {
    await page.goto("/projetos");
    await expect(page.getByTestId("project-card")).toHaveCount(5);
    for (const card of await page.getByTestId("project-card").all()) {
      await expect(card).toBeVisible();
    }
    await expect(page.getByRole("button", { name: "Mobile" })).toBeHidden();
  });
});

test("Conexão Metodista: sem botão de código e com Acessar o app (sistema em produção)", async ({
  page,
}) => {
  await page.goto("/projetos/conexao-metodista");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Conexão Metodista",
  );
  await expect(page.getByRole("link", { name: "Código" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Demo" })).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Acessar o app" }),
  ).toHaveAttribute("href", "https://www.conexaometodista.com.br");
});

test("Lumina em inglês: selo 'live', dois repositórios e diagrama uma vez", async ({
  page,
}) => {
  await page.goto("/en/projects/lumina");
  await expect(page.getByText("live", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Code/ })).toHaveCount(2);
  // O MDX já embute o diagrama: o layout não pode desenhar outro.
  await expect(page.locator('main img[src*="arquitetura"]')).toHaveCount(1);
  await expect(
    page.getByRole("link", { name: "All projects" }),
  ).toHaveAttribute("href", "/en/projects");
});

test("só projetos 'live' mostram o selo de no ar", async ({ page }) => {
  await page.goto("/projetos/checkpoint");
  await expect(page.getByText("no ar", { exact: true })).toHaveCount(0);
  await expect(page.getByText("fora do ar", { exact: true })).toBeVisible();
});

// Hierarquia dos títulos: h1, h2 da lista, h3 dos projetos, h2 do arquivo (sem pulo).
for (const [path, lista, arquivo] of [
  ["/projetos", "Projetos", "Arquivo acadêmico"],
  ["/en/projects", "Projects", "Academic archive"],
] as const) {
  test(`${path}: títulos em ordem, sem pular nível`, async ({ page }) => {
    await page.goto(path);
    const headings = await page
      .locator("main")
      .getByRole("heading")
      .evaluateAll((els) =>
        els.map((el) => ({
          level: Number(el.tagName.slice(1)),
          text: el.textContent?.trim() ?? "",
        })),
      );
    expect(headings.slice(0, 2)).toEqual([
      { level: 1, text: headings[0]?.text },
      { level: 2, text: lista },
    ]);
    expect(headings.filter((h) => h.level === 3)).toHaveLength(5);
    expect(headings.at(-1)).toEqual({ level: 2, text: arquivo });
    for (let i = 1; i < headings.length; i++) {
      expect(
        (headings[i]?.level ?? 0) - (headings[i - 1]?.level ?? 0),
      ).toBeLessThanOrEqual(1);
    }
    const { violations } = await new AxeBuilder({ page })
      .withRules(["heading-order"])
      .analyze();
    expect(violations).toEqual([]);
  });
}

// A faixa do próximo projeto é um link só, em bloco rubi, antes do rodapé.
for (const [from, name, to] of [
  ["/projetos/lumina", /Próximo projeto/, "/projetos/conexao-metodista"],
  ["/projetos/prime-edu", /Próximo projeto/, "/projetos/lumina"],
  ["/en/projects/lumina", /Next project/, "/en/projects/conexao-metodista"],
] as const) {
  test(`${from}: a faixa do próximo projeto leva a ${to}`, async ({ page }) => {
    await page.goto(from);
    const band = page.getByRole("link", { name });
    await expect(band).toHaveAttribute("href", to);
    await expect(band).toHaveClass(/on-accent/);
    // Foco pelo teclado: o contorno aparece (outline-style só com :focus-visible).
    await band.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(band).toBeFocused();
    await expect(band).toHaveCSS("outline-style", "solid");
    await expect(band).not.toHaveCSS("outline-width", "0px");
    await band.click();
    await expect(page).toHaveURL(to);
  });
}

test("estudo de caso tem JSON-LD CreativeWork e um só h1", async ({ page }) => {
  await page.goto("/projetos/lumina");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  const json = await page
    .locator('script[type="application/ld+json"]')
    .first()
    .textContent();
  expect(JSON.parse(json ?? "{}")).toMatchObject({
    "@type": "CreativeWork",
    name: "Lumina Influence AI",
  });
});

test.describe("em 360 px", () => {
  test.use({ viewport: { width: 360, height: 800 } });

  for (const path of [...LIST_PATHS, ...CASE_PATHS]) {
    test(`${path} não rola na horizontal`, async ({ page }) => {
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test("o diagrama rola dentro do próprio contêiner em vez de encolher", async ({
    page,
  }) => {
    await page.goto("/projetos/lumina");
    const diagram = page.locator('main img[src*="arquitetura"]');
    await diagram.scrollIntoViewIfNeeded();
    const box = await diagram.boundingBox();
    // Tamanho real (960 px): nunca encolhe abaixo disso, só rola.
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(959);
    const scroller = diagram.locator("xpath=..");
    const { scrollWidth, clientWidth } = await scroller.evaluate((el) => ({
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
    }));
    expect(scrollWidth).toBeGreaterThan(clientWidth);
    // A rolagem fica no contêiner: o corpo da página não rola na horizontal.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

for (const path of [...LIST_PATHS, ...CASE_PATHS]) {
  test(`axe sem violações sérias em ${path}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page }).analyze();
    const serious = violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical",
    );
    expect(
      serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(" | ")}`),
    ).toEqual([]);
  });
}

// `.on-accent` fica em @layer base: o utilitário `hover-fine:bg-accent-strong` precisa vencê-lo.
test("faixa Próximo projeto escurece com o mouse sobre ela", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "sem hover: o Pixel 7 emula toque, não mouse fino");
  await page.goto("/projetos/lumina");
  const band = page.getByRole("link", { name: /Próximo projeto/ });
  await band.scrollIntoViewIfNeeded();
  await expect(band).toHaveCSS("background-color", "rgb(208, 12, 80)");
  await band.hover();
  await expect(band).toHaveCSS("background-color", "rgb(144, 12, 62)");
});

test("em 1280x800 a capa do estudo de caso não passa de 70svh (560 px)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.route(/\.(avif|webp|png)$/, (route) => route.abort());
  await page.goto("/projetos/lumina");
  const box = await page.getByTestId("case-cover").boundingBox();
  expect(box?.height ?? 0).toBeLessThanOrEqual(560);
  expect(box?.height ?? 0).toBeGreaterThan(300);
});

test("a lista de projetos só atrasa a volta a 1, nunca o apagar", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "sem hover: o Pixel 7 emula toque, não mouse fino");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/projetos");
  const items = page.locator("li[data-project-slug]");
  await expect(items.nth(1)).toHaveCSS("transition-delay", "0.1s");
  await page.getByTestId("project-card").first().hover();
  await expect(items.nth(1)).toHaveCSS("opacity", "0.45");
  await expect(items.nth(1)).toHaveCSS("transition-delay", "0s");
});
