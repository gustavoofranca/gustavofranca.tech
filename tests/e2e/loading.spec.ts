import { expect, test } from "@playwright/test";

// O load pode vir antes da primeira pintura. O React e a experiência só podem disputar a rede
// e o processador depois que a página já apareceu (ADR 0003).
for (const path of ["/", "/projetos/lumina", "/projetos", "/contato"]) {
  test(`${path}: o JavaScript pesado só baixa depois da primeira pintura`, async ({
    page,
  }) => {
    await page.goto(path);
    const heavy = () =>
      page.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .filter(({ name }) => /\/(client|experience)\.[^/]+\.js$/.test(name))
          .map(({ startTime }) => startTime),
      );
    await expect.poll(async () => (await heavy()).length).toBe(2);
    const painted = await page.evaluate(
      () =>
        performance.getEntriesByName("first-contentful-paint")[0]!.startTime,
    );
    for (const start of await heavy()) {
      expect(start).toBeGreaterThanOrEqual(painted);
    }
  });
}
