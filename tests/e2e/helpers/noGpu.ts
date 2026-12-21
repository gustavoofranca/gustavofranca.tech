import type { Page } from "@playwright/test";

// Faz o navegador do teste se comportar como o de um visitante sem placa de vídeo: recusa
// contexto WebGL que pede `failIfMajorPerformanceCaveat`, e o produto cai na lista de
// projetos desde o começo (src/scripts/carousel/boot.ts).
// Por que existe: o Chromium headless (local e no CI) desenha WebGL por software (SwiftShader)
// e aceita esse pedido, então o carrossel liga de verdade e deixa a thread principal ocupada
// por segundos (quadros de 60 a 280 ms). Specs que não são sobre o carrossel (camadas do
// Lumina, CSP, hidratação) ficam, sem isto, dependentes dessa carga. O carrossel em si é
// coberto por carousel.spec.ts, com WebGL ligado, inclusive violações de CSP.
export async function refuseSoftwareGl(page: Page) {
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
}
