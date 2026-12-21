# 0005. Capa no estudo de caso, resposta ao clique e confirmação de envio

- **Data:** 2026-12-13
- **Status:** aceita. Nota (ADR 0007): o cartão de projeto virou linha (`ProjectRow`); a transição da capa vale em `/projetos` → estudo de caso e não existe no carrossel da home, onde a imagem está dentro do WebGL.

## Contexto

O ADR 0004 deixou o movimento restrito a hover, foco e scroll. Faltava ligar o cartão ao estudo de caso, que abria sem imagem no topo, dar resposta ao clique nos botões e suavizar a confirmação de envio do formulário. O Gustavo escolheu só essas três; inclinação 3D, diagrama fixo, objeto 3D e fade do filtro ficaram fora. Os limites não mudam: CSP sem `'unsafe-inline'`, LCP < 1,5 s, CLS < 0,05, JS da home ≤ 80 KB.

## Decisão

Três efeitos em CSS nativo, sem JS novo, cada um desligado com movimento reduzido:

1. **Capa (V2):** o estudo de caso ganha a capa depois do título, do resumo e dos botões Demo e Código (abaixo dela, os botões saíam da primeira tela; decisão do Gustavo em 2026-12-13). Projeto com capa em arte (`coverIsArt` no frontmatter: Checkpoint, Prime Edu e Restaurant Management) abre sem ela, porque só repetiria o título e a stack; neles o cartão esmaece, até existir uma imagem real. O cartão cujo link tem o foco e essa moldura levam `view-transition-name: project-cover`, na view transition entre documentos que o site já declara.
2. **Clique (P1):** utilitário `pressable`, `scale` 0,97 em `:active` nos botões.
3. **Envio (E1):** a mensagem de sucesso entra com `@starting-style` (`opacity` e `translate`); a de erro aparece na hora.

Durações e curva só pelos tokens (`--duration-fast`, `--duration-base`, `--ease-out-expo`).

## Alternativas consideradas

- **`pageswap` com JS para nomear o cartão na saída:** cobriria a volta e o Safari, mas põe script em toda página para um detalhe. Sem o script, a volta depende do cache de voltar (bfcache): se a lista é restaurada dele, o foco continua no link e a capa faz o caminho inverso (visto no Chromium em 2026-12-13); se recarrega, o foco se perde e a capa só esmaece. Os dois casos são aceitos.
- **Um nome por projeto com `attr()`:** `attr()` em `view-transition-name` não tem suporte amplo, e um nome por cartão pelo HTML pediria `style=""`, que a CSP bloqueia.
- **Capa acima do título:** no celular empurraria o título para baixo; ele deve ser a primeira coisa lida, e a capa ainda começa na primeira tela.

## Consequências

- A capa passa a ser o LCP provável do estudo de caso: `loading="eager"`, `fetchpriority="high"` e moldura 16:10 que reserva o espaço antes de a imagem chegar.
- O Safari não foca link no clique, e o Firefox estável não tem view transition entre documentos: lá fica a troca de página de sempre.
- Nome repetido numa página faz o navegador pular a transição inteira: quem puser outro `project-cover` precisa garantir um só por página.
- A emulação de celular do Playwright aborta a transição ("Viewport size changed"): os testes dela usam `isMobile: false`.

## Referências

- Chrome, view transitions entre documentos: https://developer.chrome.com/docs/web-platform/view-transitions/cross-document
- MDN, `view-transition-name`: https://developer.mozilla.org/en-US/docs/Web/CSS/view-transition-name
- MDN, `@starting-style`: https://developer.mozilla.org/en-US/docs/Web/CSS/@starting-style
- WCAG 2.2, 2.3.3 Animation from Interactions: https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html
