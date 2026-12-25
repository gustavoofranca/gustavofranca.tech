import { expect, test, type Page } from "@playwright/test";

// Do fim da barra ao começo do título da página, em px; negativo é título tapado.
const gapUnderHeader = (page: Page) =>
  page.evaluate(() => {
    const bar = document.querySelector("body > header > div")!;
    const title = document.querySelector("main h1")!;
    return (
      title.getBoundingClientRect().top - bar.getBoundingClientRect().bottom
    );
  });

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
    test(`${path}: o cabeçalho sai na descida e volta na subida`, async ({
      page,
    }) => {
      await page.goto(path);
      const header = page.locator("body > header");
      await expect(header).toBeInViewport({ ratio: 1 });
      await expect(page.locator("html")).toHaveClass(/\blenis\b/);
      await page.evaluate(() => scrollTo({ top: 2000, behavior: "instant" }));
      await expect(header).not.toBeInViewport();
      await page.evaluate(() => scrollBy({ top: -300, behavior: "instant" }));
      await expect(header).toBeInViewport({ ratio: 1 });
      // Com o foco dentro dele, a descida não o leva embora.
      await header.getByRole("link", { name: "Gustavo França" }).focus();
      await page.evaluate(() => scrollBy({ top: 600, behavior: "instant" }));
      await page.waitForTimeout(400);
      await expect(header).toBeInViewport({ ratio: 1 });
    });
  }

  // --header-h é fixo no CSS: se o cabeçalho mudar de altura, este teste avisa. A barra
  // flutua, então ele guarda também a folga embaixo dela.
  for (const width of [360, 639, 640, 1280]) {
    test(`${width}px: --header-h cobre o cabeçalho e é o scroll-padding`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      const { bottom, padding } = await page.evaluate(() => ({
        bottom: document.querySelector("body > header")!.getBoundingClientRect()
          .bottom,
        padding: parseFloat(
          getComputedStyle(document.documentElement).scrollPaddingTop,
        ),
      }));
      expect(padding - bottom).toBeGreaterThanOrEqual(0);
      expect(padding - bottom).toBeLessThanOrEqual(16);
    });
  }

  // Celular deitado, 320 px de largura e zoom de 400%: a barra não pode tapar o título.
  for (const [width, height] of [
    [844, 390],
    [320, 568],
    [320, 200],
  ] as const) {
    for (const path of ["/", "/projetos", "/privacidade", "/projetos/lumina"]) {
      test(`${path} em ${width} × ${height}: o título começa abaixo do cabeçalho`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height });
        await page.goto(path);
        expect(await gapUnderHeader(page)).toBeGreaterThanOrEqual(0);
      });
    }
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

  // A cidade vale na busca se estiver no texto que a pessoa lê, não só nos metadados.
  for (const [path, place] of [
    ["/", "Guarapuava, PR"],
    ["/en/", "Guarapuava, Brazil"],
  ] as const) {
    test(`${path} diz a cidade na abertura e no rodapé`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator(".hero")).toContainText(place);
      await expect(page.locator("body > footer")).toContainText(place);
    });
  }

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

  // Sem a paleta os links aparecem e a barra fica com duas linhas.
  for (const path of ["/", "/projetos"]) {
    test(`${path} no celular: a barra não cobre o título`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(path);
      expect(await gapUnderHeader(page)).toBeGreaterThanOrEqual(0);
    });
  }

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
    await expect(
      page.getByRole("link", { name: "Sobre", exact: true }),
    ).toBeVisible();
    await page.getByRole("link", { name: "EN — English" }).click();
    await expect(page).toHaveURL(/\/en\/$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.getByRole("link", { name: "PT — Português" }).click();
    await expect(page).toHaveURL(/\/$/);
  });
});
