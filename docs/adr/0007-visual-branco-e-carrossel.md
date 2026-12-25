# 0007. Visual branco: um tema só, fonte em dois arquivos, nome que alarga e carrossel em WebGL à mão

- **Data:** 2026-12-21
- **Substituído em parte pelo ADR 0009** (versão 3.0): continuam o tema único e a paleta; o nome que alarga e o carrossel saíram.
- **Substituído em parte pelo ADR 0008** (2026-12-22): a rolagem passa pelo Lenis quando há movimento permitido, GSAP entra fora do carrossel e o teto de JS da home é 130 KB. O carrossel segue como descrito aqui.
- **Status:** aceita. Substitui a direção visual dos ADR 0004 (luz do cartão, terminal, aurora, pulso do selo) e 0005 (capa só em cartão); o que sobra desses ADR está anotado neles.

## Contexto

O Gustavo aprovou em 2026-12-16 um visual novo (spec `docs/superpowers/specs/2026-12-16-visual-branco-design.md`): fundo branco, letra preta e rubi `#D00C50`, nome gigante no topo e carrossel curvo de projetos. Os limites não mudam: LCP < 1,5 s, CLS < 0,05, JS da home ≤ 80 KB gzip, fontes da home ≤ 52 KB, Performance ≥ 95, Acessibilidade e SEO 100, CSP sem `'unsafe-inline'` (ADR 0002), WCAG 2.2 AA.

## Decisão

1. **Só branco.** Sai o tema escuro, o botão de tema, `data-theme` e a opção de tema no ⌘K. `color-scheme: light` fixo; a preferência de tema salva em visita antiga é apagada. O sinal de "JavaScript ligado" é o atributo `data-js` no `<html>`. Os únicos blocos de outra cor são `.on-ink` (preto, só o bloco do Lumina) e `.on-accent` (rubi, contato e "Próximo projeto"); eles redefinem os mesmos tokens, e o componente continua só usando o token.
2. **Fonte em dois arquivos.** A Archivo (OFL) substitui a Inter em tudo. `archivo-latin-wght-400-800.woff2` traz o texto (peso 400 a 800, largura fixa em 100); `archivo-nome-wdth-62-125.woff2` traz só as letras de "GustavoFranç", em peso 800 com o eixo de largura aberto (62 a 125). Um arquivo só com os dois eixos era pesado demais para o orçamento de 52 KB; assim o texto não paga o eixo de largura. A JetBrains Mono ficou só em `code` e `pre` dos estudos de caso (`--font-code`), e a home não a baixa.
3. **Largura das letras: exceção a "só `transform` e `opacity`".** O nome alarga as letras sob o bloco rubi mudando `font-stretch` (eixo `wdth`) de cada letra, o que dispara layout. É aceitável porque as sete letras ficam num bloco de posição fixa, de altura reservada, que não empurra nada (CLS 0), e porque a regra vale só no topo. O bloco em si anda com `translate`. Sem mouse (toque) ou com movimento reduzido, nada disso liga: o nome fica parado na posição inicial, que já vem pintada no CSS (`src/styles/heroName.css`), sem esperar JavaScript. Os valores dinâmicos entram pelo CSSOM (`style.setProperty`), que a CSP libera; nunca por `style=""`.
4. **WebGL escrito à mão, sem GSAP nem Three.js.** O carrossel curvo e o vidro das bordas (liso, com prisma; até 2026-12-21 era canelado, em frisos, e foi trocado porque as fileiras pareciam defeito) são um programa de shader próprio sobre um canvas (`src/scripts/carousel/`). Os sites de referência usam GSAP e Three.js e pesam de 3 a 49 MB. Aqui o chunk baixado sob demanda tem **teto de 6 KB gzip**, conferido por `npm run budget` (que falha se nenhum chunk `carousel*.js` for achado, para renomear o arquivo não desligar a checagem). O `boot.ts` que entra na home tem poucos bytes e conta nos 80 KB. O download só começa quando a seção está a uma tela de distância.
5. **Rolagem que gira, sem interceptar a roda.** A seção do carrossel é alta (meia tela por projeto, no máximo 300 svh) e a cena fica presa com `position: sticky`. É a rolagem normal do navegador: nenhum `wheel` com `preventDefault`, então a barra, o teclado, o toque e o voltar funcionam. Cada projeto tem uma pequena parada. Arrastar, setas, botões e clique no vizinho andam em sincronia com a rolagem.
6. **Sem GPU, lista simples.** O efeito liga só com WebGL 2 de verdade. `boot.ts` cria um contexto de teste com `failIfMajorPerformanceCaveat` e ainda recusa renderizador por software (SwiftShader, llvmpipe etc.), porque o Chromium headless e máquinas virtuais aceitam o contexto e desenham a 60 a 280 ms por quadro. Nesses casos a seção recebe `data-carousel-flat`: deixa de ficar presa e a lista real de projetos (HTML com link, texto e imagem, rolando na horizontal) segue valendo. O mesmo vale para falha de download, shader que não compila, perda de contexto. Movimento reduzido e tela baixa demais para a cena não passam pelo atributo: o CSS (`carousel.css`, `prefers-reduced-motion: no-preference and min-height: 540px`) mantém a lista; com GPU e movimento reduzido a cena liga, só não prende. Custo aceito: quem tem GPU na lista de bloqueio do navegador vê a lista.
7. **`body` com `overflow-x: clip`**, no lugar de `hidden`, para o nome gigante e o canvas não criarem barra lateral nem quebrarem o `sticky` (um ancestral com `overflow: hidden` vira o contêiner de rolagem e desliga o `sticky`).
8. **SVGs dos diagramas espelham os tokens com cores literais.** SVG não enxerga variáveis CSS quando vira imagem; então `src/assets/projects/*/arquitetura.svg` repete os valores de `tokens.css` (`#ffffff`, `#000000`, `#55555c`, `#d00c50`) e a imagem de compartilhamento (`src/lib/og.ts`) faz o mesmo. É a única exceção a "cor literal só em `tokens.css`", ao lado do espelho do `og.ts`. A `font-family` dos SVGs só vale quando o SVG está **inline** no HTML (herda a Archivo da página). Como os diagramas entram por `<img>` (`astro:assets`), eles não herdam fontes da página nem baixam as próprias: o texto cai na primeira fonte do sistema da lista (`ui-sans-serif`, `system-ui`, `sans-serif`). A `font-family` com a Archivo só passa a valer se um diagrama virar SVG inline; hoje a aparência vem do sistema, e quem editar um diagrama precisa deixar folga nas caixas para a largura de outra fonte. Em tela estreita o diagrama rola na horizontal (`MdxImage.astro`), não encolhe.
9. **Teto do rubi:** rubi sobre preto dá 3,9:1, então serve só para forma ou texto grande; texto pequeno em rubi só sobre branco (5,4:1) e branco sobre rubi (5,4:1). No diagrama do Lumina o rubi fica só na API, que é o elemento principal.
10. **Forma:** cantos retos (`--radius-card` e `--radius-control` são 0), sem sombra e sem degradê. Cartão deixa de ser padrão: projeto vira linha grande.

## Alternativas consideradas

- **Trocar só as cores e o topo:** o resto continuaria com a cara do site antigo.
- **GSAP e Three.js:** chegam ao mesmo visual com dezenas de KB a mais e jogam fora o que já funciona; estourariam o LCP.
- **Interceptar a roda (scroll hijacking, Lenis):** quebra teclado, barra de rolagem e leitor de tela, e brigaria com a regra de nada ser surpresa para quem rola.
- **Uma fonte com wght e wdth para tudo:** passava de 52 KB só nas fontes da home.
- **Animar a largura das letras com `scale`:** deforma o traço (grossura desigual); o eixo `wdth` redesenha a letra de verdade.
- **Cair para a lista só pelo `failIfMajorPerformanceCaveat`:** não recusa o renderizador por software no Chromium headless (visto no CI).
- **Manter o tema escuro como opção:** dobra o que testar e o contraste a medir, e o Gustavo pediu só branco.

## Consequências

- O `npm run lhci` (headless, sem GPU) mede a home **em lista**, sem a cena. O LCP com a cena só se mede com GPU real; o CI não cobre esse caminho no Lighthouse. Quem mexer no carrossel confere o LCP à mão num navegador com GPU.
- **LCP da home:** a medição da Tarefa 8 deu 1509 ms (limite 1500). A causa era a cadeia HTML, CSS, fonte do texto: o navegador só pedia a Archivo depois do CSS. A home agora faz `preload` das duas fontes (nome e texto, `BaseLayout.astro`, prop `preloadNameFont`), e o LCP simulado caiu para ~1430 ms. Só a home faz isso; o ADR 0003 tinha testado preload com as fontes antigas (50 KB) e não ganhou, mas com 26 KB de texto a conta é outra.
- Os e2e do carrossel que precisam da cena retiram a recusa de renderizador por software por `addInitScript` em `getContext`, sem gancho no código de produto; nas máquinas com GPU real os testes de "sem GPU" são pulados.
- Peso fora de 400 a 800 ou caractere fora das fontes exige gerar os subconjuntos de novo (`npm run fonts:subset`); o `npm run audit:fonts` falha listando o caractere. Símbolo (⌘, setas) vira SVG inline (ADR 0003).
- O Safari e o Firefox não rodam todos os caminhos do mesmo jeito (sem `WEBGL_debug_renderer_info` só o `failIfMajorPerformanceCaveat` protege). Falta teste em iPhone e Android de verdade antes de publicar.
- Mudar a altura da cena ou a fração de rolagem por projeto exige rever `src/lib/carousel.ts` (`scrollToPosition`), o CSS da seção e `tests/e2e/carousel.spec.ts`.

## Referências

- MDN, `position: sticky` e contêiner de rolagem: https://developer.mozilla.org/en-US/docs/Web/CSS/position
- MDN, `overflow: clip`: https://developer.mozilla.org/en-US/docs/Web/CSS/overflow
- MDN, `font-stretch` e o eixo `wdth`: https://developer.mozilla.org/en-US/docs/Web/CSS/font-stretch
- MDN, `getContext` e `failIfMajorPerformanceCaveat`: https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/getContext
- WCAG 2.2, 2.2.2 Pause, Stop, Hide: https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html
- WCAG 2.2, 2.3.3 Animation from Interactions: https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html
- WCAG 2.2, 1.4.1 Use of Color: https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html
- SIL Open Font License 1.1: https://openfontlicense.org/open-font-license-official-text/
