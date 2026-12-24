import { expect, test } from "@playwright/test";

// Número de mentira, o mesmo do playwright.config.ts: o de verdade não entra no Git.
const PHONE = "5500000000000";

for (const [path, label] of [
  ["/", "Conversar no WhatsApp"],
  ["/en/", "Chat on WhatsApp"],
  ["/contato", "Conversar no WhatsApp"],
  ["/en/contact", "Chat on WhatsApp"],
] as const) {
  test(`${path}: o WhatsApp abre no clique e o número não está no HTML`, async ({
    page,
    context,
  }) => {
    await context.route("https://wa.me/**", (route) =>
      route.fulfill({ contentType: "text/html", body: "ok" }),
    );
    const response = await page.goto(path);
    expect(await response!.text()).not.toContain(PHONE);
    const popup = context.waitForEvent("page");
    await page.getByRole("button", { name: label }).click();
    await expect(await popup).toHaveURL(`https://wa.me/${PHONE}`);
  });
}

test.describe("sem JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  for (const path of ["/", "/contato"]) {
    test(`${path}: sem o botão, que não funcionaria`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("[data-whatsapp]")).toBeHidden();
    });
  }
});
