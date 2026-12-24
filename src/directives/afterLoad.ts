import type { ClientDirective } from "astro";
import { afterPaint } from "../scripts/afterPaint";

// client:afterload — hidrata depois da primeira pintura, com o navegador ocioso.
// O client:idle sozinho dispara assim que a thread fica livre, que num celular pode ser
// antes de a imagem do LCP e as fontes chegarem: o runtime do React (~65 KB gzip) da
// paleta ⌘K disputava banda com elas. A paleta só é usada por atalho ou clique, então
// pode esperar a página aparecer.
// https://docs.astro.build/en/reference/integrations-reference/#addclientdirective-option
const afterLoad: ClientDirective = (load) =>
  afterPaint(async () => {
    const run = await load();
    await run();
  });

export default afterLoad;
