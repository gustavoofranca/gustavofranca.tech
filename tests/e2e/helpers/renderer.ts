import type { Page } from "@playwright/test";

// Mesma sonda do produto (src/scripts/carousel/boot.ts): o navegador do teste desenha WebGL
// por software? Em Chromium headless, sim (SwiftShader); com placa de vídeo de verdade, não.
// Precisa de uma página já aberta.
export async function drawsBySoftware(page: Page): Promise<boolean> {
  const renderer = await page.evaluate(() => {
    const gl = document
      .createElement("canvas")
      .getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    if (!gl) return "recusado";
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    return info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
  });
  return /recusado|swiftshader|llvmpipe|softpipe|software|basic render/i.test(
    renderer,
  );
}
