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

// O Chrome headless (e o de máquina virtual ou sem placa de vídeo) aceita o SwiftShader
// mesmo com `failIfMajorPerformanceCaveat`: sem init script nenhum, o produto tem de
// reconhecer o desenho por software pelo nome do renderizador e cair na lista.
test("renderizador por software (SwiftShader) aceito pelo navegador: lista, faixa zero", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const renderer = await page.evaluate(() => {
    const gl = document
      .createElement("canvas")
      .getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    return gl && info
      ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
      : "";
  });
  test.skip(
    !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer),
    "este navegador tem placa de vídeo de verdade",
  );
  const section = page.locator("[data-carousel]");
  await expect(section).toHaveAttribute("data-carousel-flat", "");
  await expect(section).not.toHaveAttribute("data-carousel-state", "on");
});

// A seção pode entrar na zona de carga (uma tela de margem) antes de o navegador ficar
// livre para o teste do contexto: rolagem rápida ou página recarregada lá embaixo. O
// veredito tem de vir antes da cena; senão ela liga por software e só depois cai na lista.
test("rolar antes do navegador ficar livre também não liga a cena por software", async ({
  page,
}) => {
  await page.addInitScript(() => {
    // O teste do contexto só acontece pelo caminho da rolagem.
    window.requestIdleCallback = ((callback: () => void) =>
      window.setTimeout(callback, 10_000)) as typeof window.requestIdleCallback;
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await page.evaluate(() => {
    scrollTo(
      0,
      document.querySelector("#projetos")!.getBoundingClientRect().top +
        scrollY,
    );
  });
  const section = page.locator("[data-carousel]");
  await expect(section).toHaveAttribute("data-carousel-flat", "");
  await page.waitForTimeout(1500);
  await expect(section).not.toHaveAttribute("data-carousel-state", "on");
});
