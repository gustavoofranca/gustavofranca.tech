import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const CASES = [
  {
    path: "/agora",
    blocks: ["Estudando", "Construindo", "Lendo"],
    updated: "Atualizado em",
  },
  {
    path: "/en/now",
    blocks: ["Studying", "Building", "Reading"],
    updated: "Updated",
  },
];

for (const { path, blocks, updated } of CASES) {
  test(`${path}: h1, três blocos e data de atualização`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    for (const name of blocks) {
      await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
    }
    await expect(page.locator("main")).toContainText(updated);
    await expect(page.locator("main time")).toHaveAttribute(
      "datetime",
      /^\d{4}-\d{2}$/,
    );
  });

  test(`${path}: sem violações graves de acessibilidade`, async ({ page }) => {
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(
      violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      ),
    ).toEqual([]);
  });
}

test("o link do rodapé leva a /agora em PT e a /en/now em EN", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("footer").getByRole("link", { name: "Agora" }).click();
  await expect(page).toHaveURL(/\/agora$/);
  await page.goto("/en/");
  await page.locator("footer").getByRole("link", { name: "Now" }).click();
  await expect(page).toHaveURL(/\/en\/now$/);
});

test("a troca de idioma vai de /agora para /en/now", async ({ page }) => {
  await page.goto("/agora");
  await page
    .getByRole("link", { name: /english|EN/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/en\/now$/);
});
