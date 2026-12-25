import { expect, test, type Page } from "@playwright/test";
import { STORY_LENGTH } from "../../src/lib/storyline";

// A história do rubi: com rolagem os quadros passam para o lado; sem ela viram uma lista.

const story = (page: Page) => page.locator("[data-story]");
const steps = (page: Page) => story(page).locator("li");

// Leva a rolagem a um passo da linha do tempo (src/lib/storyline.ts).
const goTo = (page: Page, time: number) =>
  story(page).evaluate((section, part) => {
    const start = parseFloat(getComputedStyle(section).paddingTop);
    const top = section.getBoundingClientRect().top + scrollY + start;
    const travel = section.clientHeight - start - innerHeight;
    scrollTo({ top: top + part * travel, behavior: "instant" });
  }, time / STORY_LENGTH);

// Quais etapas têm o título inteiro dentro da janela.
const inView = (page: Page) =>
  steps(page).evaluateAll((all) =>
    all.flatMap((step, i) => {
      const box = step.querySelector("h3")!.getBoundingClientRect();
      const inside =
        box.left >= 0 &&
        box.right <= document.documentElement.clientWidth &&
        box.top >= 0 &&
        box.bottom <= innerHeight;
      return inside ? i : [];
    }),
  );

for (const path of ["/", "/en/"]) {
  test(`história ${path}: a rolagem passa as quatro etapas para o lado`, async ({
    page,
  }) => {
    await page.goto(path);
    await expect(steps(page)).toHaveCount(4);
    for (const [step, time] of [0.5, 3, 6.5, 10].entries()) {
      await goTo(page, time);
      await expect.poll(() => inView(page)).toEqual([step]);
      // O palco não alarga a página.
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        ),
      ).toBe(0);
    }
  });
}

test("a caixa sai de cena com o quadro dela e volta na subida", async ({
  page,
}) => {
  await page.goto("/");
  const box = page.getByText("sua ideia", { exact: true });
  // Ainda no "Sobre mim": nada da caixa por cima dele.
  await goTo(page, -1);
  await expect(box).toBeHidden();
  await goTo(page, 0.5);
  await expect(box).toBeVisible();
  await goTo(page, 6.5);
  await expect(box).toBeHidden();
  await goTo(page, 0.5);
  await expect(box).toBeVisible();
});

// Uma etapa embaixo da outra, todas dentro da largura da janela.
async function expectList(page: Page) {
  await expect(steps(page)).toHaveCount(4);
  let last = -Infinity;
  for (const step of await steps(page).all()) {
    await expect(step.getByRole("heading")).toBeVisible();
    const box = (await step.boundingBox())!;
    expect(box.x).toBeCloseTo(0, 0);
    expect(box.y).toBeGreaterThan(last);
    last = box.y;
  }
}

test("com movimento reduzido, a história é uma lista", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expectList(page);
});

test("se o script não baixa, a história é uma lista", async ({ page }) => {
  await page.route(/\/experience\./, (route) => route.abort());
  await page.goto("/");
  await expect(page.locator("html")).toHaveClass(/no-story/);
  await expectList(page);
});

test.describe("sem JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("a história é uma lista", async ({ page }) => {
    await page.goto("/");
    await expectList(page);
  });
});
