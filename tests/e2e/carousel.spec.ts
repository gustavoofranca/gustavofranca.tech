import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { projectsOf } from "./helpers/projects";

// Projetos da home: a lista em HTML é a base; a cena presa é só CSS (data-js, movimento
// normal, altura mínima). O efeito WebGL vem em outra tarefa.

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
