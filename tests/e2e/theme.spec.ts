import { expect, test } from "@playwright/test";

// O site tem um tema só: branco. O sistema escuro não muda nada.
for (const colorScheme of ["dark", "light"] as const) {
  test(`fundo branco com o sistema em ${colorScheme}`, async ({ browser }) => {
    const context = await browser.newContext({ colorScheme });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      "rgb(255, 255, 255)",
    );
    await expect(page.locator("html")).toHaveAttribute("data-js", "");
    const attrs = await page
      .locator("html")
      .evaluate((el) => el.getAttributeNames());
    expect(attrs.filter((name) => /theme/.test(name))).toEqual([]);
    await context.close();
  });
}

test("apaga o tema salvo em visita antiga", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("gf-theme", "dark"));
  await page.goto("/");
  expect(
    await page.evaluate(() => localStorage.getItem("gf-theme")),
  ).toBeNull();
});

test("storage bloqueado não gera erro", async ({ page }) => {
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("blocked");
      },
    });
  });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-js", "");
  expect(errors).toEqual([]);
});
