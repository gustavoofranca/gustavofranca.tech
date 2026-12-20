import { expect, test } from "@playwright/test";
import { projectsOf } from "./helpers/projects";

// Sem o helper do carousel.spec.ts: o navegador do teste recusa contexto WebGL que pede
// `failIfMajorPerformanceCaveat` (é o que faz um navegador sem placa de vídeo). O produto
// tem de cair na lista desde o começo, com faixa zero.
test("recusa de desenho por software: lista desde o início, faixa zero", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext as (
      ...args: unknown[]
    ) => unknown;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      options?: unknown,
    ) {
      const asks =
        !!options &&
        typeof options === "object" &&
        !!(options as Record<string, unknown>)["failIfMajorPerformanceCaveat"];
      if ((kind === "webgl2" || kind === "webgl") && asks) return null;
      return original.call(this, kind, options);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const section = page.locator("[data-carousel]");
  await expect(section).toHaveAttribute("data-carousel-flat", "");
  await expect(section).not.toHaveAttribute("data-carousel-state", "on");
  const extra = await page.evaluate(
    () =>
      document.querySelector("[data-carousel]")!.getBoundingClientRect()
        .height -
      document.querySelector("[data-carousel-pin]")!.getBoundingClientRect()
        .height,
  );
  expect(extra).toBe(0);
  await expect(section.locator("a.work-button-main")).toHaveCount(
    projectsOf("pt").length,
  );
});
