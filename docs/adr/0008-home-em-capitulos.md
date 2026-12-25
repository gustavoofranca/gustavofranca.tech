# 0008. Home em capítulos: GSAP e Lenis, cursor próprio e orçamento de 130 KB

- **Data:** 2026-12-22
- **Substituído pelo ADR 0009** (versão 3.0), menos o teto de 130 KB de JS na home, que continua.
- **Status:** aceita. Substitui em parte os ADR 0004 e 0007 (ver "O que este ADR substitui").

## Contexto

Depois do visual branco (ADR 0007), o Gustavo achou a home "simples demais": queria chegar mais perto dos sites de referência que tinha mandado, com seções maiores e bem divididas, mais conteúdo, rolagem suave, fundo que muda de cor entre as seções e um cursor que reage. Ele rolou um protótipo (`docs/superpowers/prototipos/home-gsap/`) e aprovou a direção, mantendo o carrossel curvo como estava. Spec: `docs/superpowers/specs/2026-12-22-home-em-capitulos-design.md`.

Não podiam piorar: LCP < 1,5 s, CLS < 0,05, Performance ≥ 95, Acessibilidade e SEO 100, CSP sem `'unsafe-inline'`, teclado e leitor de tela, e a página legível sem JavaScript ou com movimento reduzido.

## Decisão

A abordagem 2 da spec: **GSAP (core e ScrollTrigger) e Lenis**, só pelo npm, num chunk próprio (`src/scripts/motion/`).

- **Carga:** `boot.ts` (poucos bytes, em todas as páginas) importa o chunk depois do `load`, com o navegador livre. Com movimento reduzido nada é baixado. Sem o chunk, a página fica como veio do HTML.
- **Rolagem:** Lenis no site inteiro, com `syncTouch` desligado (no toque a rolagem é a nativa). Âncoras deslizam, descontam o cabeçalho e levam o foco. Paleta ⌘K e blocos com rolagem própria ficam fora dele.
- **Capítulos (só na home):** nove seções, cada uma com a sua cor no CSS; com movimento, o `body` troca de cor em 0,3 s. Lumina, princípios e manifesto ficam presos, só quando cabem na tela e a partir de 768 px de largura. Contadores, faixas da stack e a entrada do contato completam os efeitos.
- **Cursor:** próprio, só com mouse fino; a seta do sistema continua. É o único elemento redondo do site.
- **Nada invisível:** o que acende ou aparece parte de opacidade 0,15 (0,7 sobre rubi, para manter o contraste), nunca de 0; o contador tem o valor final no HTML e no `aria-label`.
- **Cabeçalho** preso no topo em todas as páginas.
- **Orçamento:** JS da home ≤ 130 KB gzip (antes 80 KB), com teto próprio de 55 KB para o chunk de movimento; `npm run budget` falha se o chunk não existir.

Comportamento de cada efeito: `DESIGN.md` › Movimento.

### Exceções a "só `transform` e `opacity`"

- **Cor de fundo e do texto do `body`** na troca de capítulo: repinta a janela, sem layout, por 0,3 s a cada troca.
- **`width`, `height` e `border-radius` do cursor:** o anel muda de forma conforme o que está embaixo. É um elemento `fixed`, fora do fluxo, então não causa reflow da página. Escalar com `transform` deformaria a borda.

A terceira, o `font-stretch` do nome, já vinha do ADR 0007.

## O que este ADR substitui

| Onde                                                  | Antes                                    | Agora                                                                                                      |
| ----------------------------------------------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| ADR 0004, "Biblioteca de animação"                    | GSAP e Lenis recusados                   | GSAP e Lenis entram, pelo npm (nunca CDN, por causa da CSP)                                                |
| ADR 0004, fade-in e "conteúdo nunca começa escondido" | Nada de opacidade animada ao entrar      | Esmaecido (≥ 0,15) pode; invisível, nunca                                                                  |
| ADR 0007, itens 4 e 5 e "Interceptar a roda"          | Sem GSAP; a rolagem nunca é interceptada | Lenis controla a rolagem quando há movimento permitido; o carrossel continua em WebGL à mão sobre `sticky` |
| "Nada começa sozinho" (`estilo.md`, desde o ADR 0004) | Só resposta a ação da pessoa             | As letras do nome entram na carga, em menos de 0,8 s, em CSS                                               |
| ADR 0004, 0007 e 0003, JS da home                     | ≤ 80 KB                                  | ≤ 130 KB                                                                                                   |

Continua valendo o resto: Three.js fora, carrossel com teto de 6 KB, desligamento próprio de cada efeito, CSP, e os efeitos em CSS (`animation-timeline`) onde a seção não fica presa. As camadas do Lumina (ADR 0006) passam a ser comandadas pelo ScrollTrigger só quando a seção prende.

## Alternativas consideradas

- **Capítulos leves (Lenis, cores em CSS e `position: sticky`):** menos peso e menos efeito. O Gustavo escolheu GSAP.
- **3D com Three.js:** 200 KB ou mais e risco em celular fraco.
- **`mix-blend-mode` no cabeçalho** para contrastar com qualquer fundo: branco invertido sobre rubi vira verde. O cabeçalho copia as cores do `body`.
- **Animar `scale` no cursor:** engrossa a borda e deforma a pílula em volta dos links.

## Consequências

- A home ganhou o chunk de movimento: `npm run budget` em 2026-12-22 dá 128,4 KB de 130 (movimento 52,5 de 55, carrossel 5,7 de 6). A folga é de 1,6 KB: biblioteca ou plugin novo estoura, e subir o teto é decisão do Gustavo.
- O LCP não espera o chunk (ele baixa depois do `load`), mas a folga da home já era pequena (ADR 0003); quem confere é o `lhci` no CI.
- Há dois caminhos para testar: com o motor (classe `motion-on` no `<html>`) e sem ele (movimento reduzido, sem JS, falha do chunk).
- Efeito novo em GSAP precisa ser desfeito no `destroy()` (a preferência de movimento pode mudar no meio da visita).
- Seção presa muda a altura da página: quem mede posição (âncora na URL, carrossel, testes) mede depois do `ScrollTrigger.refresh()`.
- `src/lib/motion.ts` repete em hexadecimal as cores de `tokens.css` para o GSAP interpolar: mudar um exige mudar o outro, e `tests/unit/motion.test.ts` falha se divergirem.

## Referências

- GSAP ScrollTrigger: https://gsap.com/docs/v3/Plugins/ScrollTrigger/
- Lenis, integração com o ScrollTrigger: https://github.com/darkroomengineering/lenis#gsap-scrolltrigger
- WCAG 2.2, 2.3.3 Animation from Interactions: https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html
- web.dev, High-performance CSS animations: https://web.dev/articles/animations-guide
