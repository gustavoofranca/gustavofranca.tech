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

  await page.mouse.move(700, 500);
  await expect(dot).toHaveCSS("scale", "none");
  expect(await distance(700, 500)).toBeLessThan(1);
});
