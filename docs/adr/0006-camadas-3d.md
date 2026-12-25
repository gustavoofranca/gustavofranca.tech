# 0006. Camadas do Lumina em 3D com CSS e rolagem

- **Data:** 2026-12-13
- **Substituído pelo ADR 0009** (versão 3.0).
- **Status:** aceita. Nota (ADR 0007): no visual branco a cena fica num bloco preto (`.on-ink`) de ponta a ponta, entre o carrossel e a stack; as regras abaixo não mudaram.

## Contexto

O Gustavo quis um elemento 3D que deixe a home mais bonita sem exagero, para um público de recrutadores. A escolha foi mostrar as camadas do Lumina (React, Caddy, Flask, PostgreSQL), que explicam como ele monta um sistema de ponta a ponta. Os limites do ADR 0003 e do ADR 0004 não mudam: LCP < 1,5 s (a home estava em ~1,44 s), CLS < 0,05, CSP sem `'unsafe-inline'`, JS da home ≤ 80 KB.

## Decisão

Uma seção entre os projetos em destaque e a stack (`ProjectLayers.astro`), com a lista em HTML e uma cena `aria-hidden` ao lado, só em CSS:

1. **CSS 3D, não Three.js.** `perspective` e `preserve-3d` desenham quatro retângulos. Three.js custaria cerca de 150 KB de JS, uma ilha e um canvas para o mesmo resultado, e estouraria o orçamento do LCP.
2. **A timeline é da cena, não da seção.** `view-timeline-name` na cena com `animation-range: cover 20% cover 50%`. Na seção (mais alta que a janela no celular, onde as colunas empilham), o intervalo começaria com a pilha já aberta quando a seção entrasse.
3. **O estado padrão é aberto.** Sem suporte a `animation-timeline` ou com movimento reduzido, as placas ficam abertas e paradas: o conteúdo e a imagem completa aparecem sem depender de animação. A animação (fechada para aberta) só existe dentro de `@supports (animation-timeline: view())` e `@media screen and (prefers-reduced-motion: no-preference)`: na impressão a pilha fica aberta.
4. **CSS em `src/styles/inline/projectLayers.css`**, embutido como o do hero. O CSS escopado do Astro entraria no mesmo arquivo do hero e da linha do tempo; juntos passam de 4096 bytes e viram um `<link>` bloqueante na home.

Só `transform`, cores por token, sem brilho nem sombra nova, sem `style=""`.

## Alternativas consideradas

- **Three.js ou WebGL:** ver acima.
- **Terminal do hero com profundidade (inclinar com o mouse):** depende de mouse e fica parado no celular.
- **Objeto geométrico no hero:** só enfeite, precisa de JS e disputa atenção com o terminal.
- **Timeline na seção:** o celular receberia as camadas já abertas.
- **Estado padrão fechado:** sem animação, a pilha ficaria parada fechada e ilegível.

## Consequências

- A ordem das camadas é uma simplificação (o Caddy serve o React e repassa a API); o diagrama completo fica no estudo de caso.
- Navegadores sem `animation-timeline` mostram a pilha aberta.
- Mudar a altura da cena exige rever o intervalo `cover 20% cover 50%` e o teste de `tests/e2e/motion.spec.ts`.

## Referências

- MDN, `view-timeline-name`: https://developer.mozilla.org/en-US/docs/Web/CSS/view-timeline-name
- MDN, `animation-range`: https://developer.mozilla.org/en-US/docs/Web/CSS/animation-range
