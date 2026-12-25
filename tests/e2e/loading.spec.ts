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

// Numa máquina lenta a imagem da abertura chega depois do texto. As de baixo e o JavaScript
// pesado esperam por ela; juntos na fila, o LCP ia de 1,36 s para 1,58 s (ADR 0003).
test("home: o resto só entra na fila depois da imagem da abertura", async ({
  page,
}) => {
  await page.route(/\/claro\.[^/]+\.(avif|webp)$/, async (route) => {
    await new Promise((done) => setTimeout(done, 500));
    await route.continue();
  });
  await page.goto("/");
  const times = () =>
    page.evaluate(() => {
      const files = performance.getEntriesByType(
        "resource",
      ) as PerformanceResourceTiming[];
      const opening = document.querySelector<HTMLImageElement>(
        'img[loading="eager"]',
      )!;
      return {
        opening: files.find(({ name }) => name === opening.currentSrc)
          ?.responseEnd,
        rest: files
          .filter(({ name }) =>
            /\/(cover|escuro|client|experience)\.[^/]+$/.test(name),
          )
          .map(({ name, startTime }) => ({ name, startTime })),
      };
    });
  await expect
    .poll(async () => (await times()).rest.length)
    .toBeGreaterThanOrEqual(3);
  const { opening, rest } = await times();
  for (const { name, startTime } of rest) {
    expect(startTime, name).toBeGreaterThanOrEqual(opening!);
  }
});

test("home: sem o script, as capas aparecem do mesmo jeito", async ({
  page,
}) => {
  await page.route(/\.js$/, (route) => route.abort());
  await page.goto("/");
  const cover = page.locator(".cover img").first();
  await cover.scrollIntoViewIfNeeded({ timeout: 10_000 });
  await expect
    .poll(() => cover.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
});
