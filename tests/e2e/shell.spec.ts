import { expect, test } from "@playwright/test";

test.describe("cabeçalho e acessibilidade básica", () => {
  test("o primeiro Tab foca o link de pular para o conteúdo", async ({
    page,
  }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Pular para o conteúdo" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.locator("#conteudo")).toBeFocused();
  });

  for (const path of ["/", "/sobre"]) {
    test(`${path}: o cabeçalho fica no topo depois de rolar`, async ({
      page,
    }) => {
      await page.goto(path);
      await page.evaluate(() => scrollTo({ top: 2000, behavior: "instant" }));
      expect(await page.evaluate(() => scrollY)).toBeGreaterThan(500);
      const header = page.locator("body > header");
      await expect(header).toBeInViewport({ ratio: 1 });
      expect((await header.boundingBox())?.y).toBe(0);
    });
  }

  // --header-h é fixo no CSS: se o cabeçalho mudar de altura, este teste avisa.
  for (const width of [360, 639, 640, 1280]) {
    test(`${width}px: --header-h é a altura do cabeçalho e o scroll-padding`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      const { height, padding } = await page.evaluate(() => ({
        height:
          document.querySelector<HTMLElement>("body > header")!.offsetHeight,
        padding: parseFloat(
          getComputedStyle(document.documentElement).scrollPaddingTop,
        ),
      }));
      expect(Math.abs(height - padding)).toBeLessThanOrEqual(1);
    });
  }

  test("o Tab no cabeçalho preso não rola a página", async ({ page }) => {
    await page.goto("/sobre");
    await page.evaluate(() => scrollTo({ top: 2000, behavior: "instant" }));
    const before = await page.evaluate(() => scrollY);
    await page
      .locator("body > header")
      .getByRole("link", { name: "Gustavo França" })
      .focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Shift+Tab");
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => scrollY)).toBe(before);
  });

  test("com movimento, só o cabeçalho da home copia as cores do body", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const header = page.locator("body > header");
    await page.goto("/");
    await expect(page.locator("html")).toHaveClass(/\bmotion-on\b/);
    await expect(header).toHaveCSS("mix-blend-mode", "normal");
    // O fundo, o texto e o foco seguem o body, que os capítulos pintam.
    await page.evaluate(() => {
      document.body.style.setProperty("color", "rgb(1, 2, 3)");
      document.body.style.setProperty("background-color", "rgb(4, 5, 6)");
    });
    await expect(header).toHaveCSS("background-color", "rgb(4, 5, 6)");
    const about = header.getByRole("link", { name: "Sobre" });
    await expect(about).toHaveCSS("color", "rgb(1, 2, 3)");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    const home = header.getByRole("link", { name: "Gustavo França" });
    await expect(home).toBeFocused();
    await expect(home).toHaveCSS("outline-color", "rgb(1, 2, 3)");

    await page.goto("/sobre");
    await expect(page.locator("html")).toHaveClass(/\bmotion-on\b/);
    await expect(header).toHaveCSS("background-color", "rgb(255, 255, 255)");
  });

  test("o link da home mostra o nome e não existe botão de tema", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.locator("header").getByRole("link", { name: /Gustavo França/ }),
    ).toHaveText("Gustavo França");
    await expect(page.getByRole("button", { name: /tema/i })).toHaveCount(0);
  });

  test("<html lang> segue o idioma da página", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
    const res = await page.goto("/en/");
    expect(res?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });

  test("cada página tem um h1, canonical e hreflang", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://gustavofranca.tech/",
    );
    await expect(
      page.locator('link[rel="alternate"][hreflang="en"]'),
    ).toHaveAttribute("href", "https://gustavofranca.tech/en/");
    await expect(
      page.locator('link[rel="alternate"][hreflang="x-default"]'),
    ).toHaveAttribute("href", "https://gustavofranca.tech/");
    const ld = await page
      .locator('script[type="application/ld+json"]')
      .textContent();
    expect(JSON.parse(ld ?? "{}")).toMatchObject({ "@type": "Person" });
  });

  test("o botão ⌘K dispara gf:open-palette", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
      (window as unknown as { opened: number }).opened = 0;
      window.addEventListener("gf:open-palette", () => {
        (window as unknown as { opened: number }).opened += 1;
      });
    });
    await page
      .getByRole("button", { name: "Abrir paleta de comandos" })
      .click();
    expect(
      await page.evaluate(
        () => (window as unknown as { opened: number }).opened,
      ),
    ).toBe(1);
  });

  test("a troca de idioma leva à home em inglês quando a página não tem par", async ({
    page,
  }) => {
    await page.goto("/projetos/so-pt");
    await page.getByRole("link", { name: "EN — English" }).click();
    await expect(page).toHaveURL(/\/en\/$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});

test.describe("404", () => {
  test("/nao-existe responde 404 em português", async ({ page }) => {
    const res = await page.goto("/nao-existe");
    expect(res?.status()).toBe(404);
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
    await expect(page).toHaveTitle(/Página não encontrada/);
    await expect(
      page.getByRole("heading", { name: "Página não encontrada" }),
    ).toBeVisible();
    await expect(page.getByText("command not found")).toHaveCount(0);
    await expect(page.getByText("/nao-existe")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Voltar ao início" }),
    ).toBeVisible();
    await expect(page.locator("h1")).toHaveCount(1);
  });

  test("/en/nao-existe responde 404 em inglês", async ({ page }) => {
    const res = await page.goto("/en/nao-existe");
    expect(res?.status()).toBe(404);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page).toHaveTitle(/Page not found/);
    await expect(
      page.getByRole("heading", { name: "Page not found" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Back to home" }),
    ).toHaveAttribute("href", "/en/");
    await expect(page.locator("h1")).toHaveCount(1);
  });

  // A 404 não monta a paleta: um botão ⌘K ali não faria nada.
  for (const path of ["/nao-existe", "/en/nao-existe"]) {
    test(`${path} não mostra o botão da paleta`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("[data-open-palette]")).toHaveCount(0);
    });
  }
});

test("robots.txt aponta para o sitemap", async ({ request }) => {
  const res = await request.get("/robots.txt");
  expect(res.status()).toBe(200);
  const body = await res.text();
  expect(body).toContain("Allow: /");
  expect(body).toContain(
    "Sitemap: https://gustavofranca.tech/sitemap-index.xml",
  );
});

test("todo <loc> do sitemap é igual ao canonical da própria página", async ({
  page,
  request,
}) => {
  const res = await request.get("/sitemap-0.xml");
  expect(res.status()).toBe(200);
  const locs = [...(await res.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    (match) => match[1] ?? "",
  );
  expect(locs.length).toBeGreaterThan(0);
  for (const loc of locs) {
    await page.goto(new URL(loc).pathname);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      loc,
    );
  }
});

test.describe("sem JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("esconde os controles que dependem de JS e mantém os links", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("button", { name: "Abrir paleta de comandos" }),
    ).toBeHidden();
    await expect(
      page.getByRole("button", { name: "Alternar tema" }),
    ).toBeHidden();
    // exact: a home também tem "Ver projetos" e "Todos os projetos".
    await expect(
      page.getByRole("link", { name: "Projetos", exact: true }),
    ).toHaveAttribute("href", "/projetos");
    await expect(page.getByRole("link", { name: "Sobre" })).toBeVisible();
    await page.getByRole("link", { name: "EN — English" }).click();
    await expect(page).toHaveURL(/\/en\/$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.getByRole("link", { name: "PT — Português" }).click();
    await expect(page).toHaveURL(/\/$/);
  });
});
