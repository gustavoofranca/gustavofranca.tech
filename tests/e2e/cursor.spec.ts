import { expect, test } from "@playwright/test";

// O ponto rubi é o ponteiro: em cima de link ele encolhe, mas não pode sair do lugar.
test("o ponto do cursor fica no ponteiro também em cima de link", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "cursor próprio só existe com mouse");
  // Página sem o rubi: sem placa de vídeo o 3D toma o tempo do teste.
  await page.goto("/agora");
  const dot = page.locator(".cursor-dot");
  // O script do cursor entra depois do carregamento.
  await dot.waitFor({ state: "attached" });
  const distance = (x: number, y: number) =>
    dot.evaluate(
      (el, at) => {
        const box = el.getBoundingClientRect();
        return Math.hypot(
          box.x + box.width / 2 - at.x,
          box.y + box.height / 2 - at.y,
        );
      },
      { x, y },
    );

  const links = page.locator("header a:visible, header button:visible");
  const count = await links.count();
  expect(count).toBeGreaterThan(2);
  for (let i = 0; i < count; i++) {
    const box = (await links.nth(i).boundingBox())!;
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await page.mouse.move(at.x, at.y);
    await expect(dot).toHaveAttribute("data-kind", "link");
    // Já encolhido: a escala termina de mudar em 0,2 s.
    await expect(dot).toHaveCSS("scale", "0.55");
    expect(await distance(at.x, at.y)).toBeLessThan(1);
  }

  // A lente acompanha os cantos do botão: cortado sai cortado.
  const shape = (selector: string) =>
    page
      .locator(selector)
      .evaluate((el) => getComputedStyle(el).getPropertyValue("corner-shape"));
  await page.locator("[data-open-palette]").hover();
  await expect
    .poll(() => shape(".cursor-lens"))
    .toBe(await shape("[data-open-palette]"));

  await page.mouse.move(700, 500);
  await expect(dot).toHaveCSS("scale", "none");
  expect(await distance(700, 500)).toBeLessThan(1);
});

// Página sem o rubi, com botões de vidro.
const PAGE = "/projetos/lumina";

test("no botão de vidro a lente se funde a ele, que cede e volta ao lugar", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "cursor próprio só existe com mouse");
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto(PAGE);
  await page.locator(".cursor-dot").waitFor({ state: "attached" });
  const button = page.locator(".glass-button[data-glass]").first();
  await button.scrollIntoViewIfNeeded();
  // A refração é feita por tamanho de botão. Falha também se a CSP barrar o mapa.
  await expect(button).toHaveCSS("backdrop-filter", /url\("?#glass-\d+"?\)/);

  const box = (await button.boundingBox())!;
  await page.mouse.move(box.x + box.width - 12, box.y + box.height / 2);
  await expect(page.locator(".cursor-lens")).toHaveAttribute(
    "data-kind",
    "glass",
  );
  await expect(page.locator(".cursor-lens")).toHaveCSS("opacity", "0");
  await expect(button).toHaveCSS("translate", /^[3-5](\.\d+)?px/);

  await page.mouse.move(box.x + box.width / 2, box.y + box.height + 220);
  await expect(button).toHaveCSS("translate", "none");
  expect(errors).toEqual([]);
});

test("em cima de uma capa a lente vira o convite para abrir o projeto", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "cursor próprio só existe com mouse");
  await page.goto("/projetos");
  await page.locator(".cursor-dot").waitFor({ state: "attached" });
  // O link do título cobre o cartão inteiro: o ponteiro vai por coordenada.
  const cover = (await page
    .locator("[data-cover-frame]")
    .first()
    .boundingBox())!;
  await page.mouse.move(cover.x + cover.width / 2, cover.y + 60);
  const lens = page.locator(".cursor-lens");
  await expect(lens).toHaveAttribute("data-kind", "cover");
  await expect(lens).toContainText("Ver estudo de caso");
});

test("sem movimento o botão continua de vidro, parado", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(PAGE);
  const button = page.locator(".glass-button[data-glass]").first();
  await expect(button).toHaveCSS("backdrop-filter", /blur/);
  await button.hover();
  await expect(button).toHaveCSS("scale", "none");
  await expect(page.locator(".cursor-lens")).toHaveCount(0);
});
