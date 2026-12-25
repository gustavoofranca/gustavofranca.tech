---
paths:
  - "src/**/*.{astro,tsx,css}"
  - "DESIGN.md"
---

# Regras de estilo e design

A direção visual está decidida: **versão 3.0** (branco, preto e rubi, um rubi em 3D que atravessa o site, tudo cortado em ângulo; ver `DESIGN.md` e `docs/adr/0009-rubi-webgl.md`). Ela não se renegocia em tarefa de implementação; mudança de direção volta para brainstorming.

## Tokens
- Toda cor, fonte, raio e duração de animação vem de `src/styles/tokens.css` (exposto ao Tailwind via `@theme`). **Nenhuma cor literal** (`#...`, `rgb()`) fora desse arquivo; exceções: o espelho em `src/lib/og.ts` e os SVGs de diagrama, que não enxergam variáveis.
- Há um tema só (branco). Não existe tema escuro nem teste de tema no componente. `.tone-ink`, `.tone-ruby` e `.tone-surface` redefinem os tokens; o componente dentro deles usa os nomes de sempre e não testa o fundo.
- Rubi sobre preto só em forma ou texto grande (3,9:1). Texto pequeno em rubi só sobre branco.
- Token novo só com motivo, e registrado no `DESIGN.md`.

## Tailwind
- CSS fora de camada vence qualquer utilitário: regra global nova vai em `@layer` (os `.tone-*` estão em `@layer base`).
- Classes utilitárias no markup; `@apply` só em estilos de conteúdo MDX (`prose`) e em casos raros justificados.
- Ordem de classes pelo `prettier-plugin-tailwindcss`.
- Classes condicionais com `clsx` + `tailwind-merge` (`cn()` em `src/lib/cn.ts`).
- Responsivo mobile-first. Testar em 360 px, 768 px e 1280 px. Nada de rolagem horizontal na página.
- Margem lateral da página: `page-x`; topo de página interna: `page-top`; respiro vertical: `section-y`. Sem `max-w` de página.

## Forma
- Cantos cortados em ângulo (`faceted`), sem sombra nem degradê na interface: luz e sombra são do rubi. Cartão (borda e fundo) não é padrão.
- Capítulo não cria contexto de empilhamento (`transform`, `opacity`, `z-index`): o rubi passa entre o chão e o texto. Texto e botão vão em `.front`.

## Tipografia
- Geologica em tudo; JetBrains Mono só em `code` e `pre` (`--font-code`). Nada de mono em rótulo, atalho ou tag.
- Fontes auto-hospedadas, com `font-display: swap`: subconjuntos em `src/assets/fonts/` gerados do `@fontsource-variable/*` (`npm run fonts:subset`), texto em peso 400–800. A home baixa no máximo 52 KB de fonte. Peso ou caractere novo: ampliar `scripts/subset-fonts.mjs` e gerar de novo; `npm run audit:fonts` confere os glifos. Símbolo fora das fontes (⌘, setas) vira SVG inline.
- Escala tipográfica no `DESIGN.md`; títulos com `text-wrap: balance`; texto corrido com no máximo ~70 caracteres por linha.

## Movimento
- O movimento responde a mouse, arrasto, rolagem, clique, foco e envio, e só existem os efeitos listados no `DESIGN.md` › Movimento. Sozinho, só o acender do rubi no carregamento.
- Um objeto 3D só, o rubi, com motor próprio em `src/scripts/gem/`. Three.js e GSAP ficam fora; Lenis entra pelo npm, nunca por CDN (CSP).
- Shader novo atrasa o rubi: meça o tempo até `html.gem-on` sem cache. O que só aparece depois vai num programa à parte, como a casca (ADR 0009).
- Cursor próprio só com `hover: hover` e `pointer: fine`; a seta do sistema só some depois que ele aparece, e volta onde se digita.
- Só `transform`, `translate`, `scale` e `opacity` em animação. Exceções: a forma da lente do cursor e a luz do botão de vidro.
- Botão de ação é `.glass-button` (`glass.css`). Mudou cor ou luz do vidro: medir o contraste do texto com o mouse em cima, no meio e nas pontas, nos três fundos (≥ 4,5:1).
- `prefers-reduced-motion: reduce` → nada disso baixa: rolagem nativa, sem cursor próprio, imagens paradas do rubi, história em lista, conteúdo completo visível. O reset de `global.css` não alcança scroll-driven, view transition nem JS: cada efeito desliga sozinho e devolve a função que o desfaz (`experience.ts`).
- Conteúdo nunca começa invisível esperando JS ou scroll: a primeira pintura já mostra tudo. Exceção: mensagem que só existe depois de uma ação da pessoa (ADR 0005).
- Lenis controla a rolagem quando há movimento permitido; com `prefers-reduced-motion: reduce` não é iniciado e a rolagem é a nativa. Fora dele, nada de `preventDefault` em `wheel`; área com rolagem própria leva `data-lenis-prevent`. O que prende usa `position: sticky`. Sem WebGL, sem GPU ou com falha, valem as imagens paradas.
- Hover dentro de `hover-fine:` / `(hover: hover) and (pointer: fine)`.
- Animação de scroll em propriedades longas (`animation-name`, `animation-timeline`…), nunca no atalho `animation`: o minificador gera um valor que o Chrome rejeita.
- `will-change` só durante o movimento, nunca permanente.
- Valor dinâmico pelo CSSOM (`style.setProperty`); nunca `style=""` (CSP).

## Componentes e padrões visuais
- Estado de foco visível em tudo que é clicável (`focus-visible`, com o token `focus`).
- Lista sem marcador (o preflight do Tailwind tira o `list-style` de toda `<ul>`/`<ol>`) leva `role="list"`: sem ele o VoiceOver/Safari deixa de anunciar a lista. O ESLint aceita esse papel em `ul`/`ol` (`eslint.config.js`).
- Ícones: `lucide` para interface, `simple-icons` para marcas de tecnologia. Sem emoji como ícone. Ícone de stack só na stack completa (Sobre/About; na home, não, por causa do LCP) e vem do sprite externo gerado no build (`TechIcon.astro` com `<use>`, `<symbol>` em `currentColor`, nunca traçado no HTML nem `style=""`); prática sem marca usa `lucide:<nome>` de `src/lib/genericIcons.ts`. Símbolo de interface (contato) é `Icon.astro`, desenhado na página, sempre na cor do texto.
- Nível na stack: três barras (cheia sólida, vazia só contorno; funciona em `forced-colors`) com texto oculto e legenda visível; cor nunca sozinha.
- Imagens via `<Image>`/`<Picture>` do `astro:assets`, com `alt` descritivo, largura/altura definidas e AVIF/WebP.

## Textos de interface
- Primeira pessoa, direto, sem clichê ("Apaixonado por tecnologia", "Hi, I'm 👋").
- Botão diz o que acontece ("Baixar CV", "Enviar mensagem"); erro diz o que houve e como resolver.
- Todo texto visível passa pelo i18n (ver `conteudo.md`). Nenhuma string solta no componente.

## Antes de entregar uma tela
1. Rodar `web-design-guidelines` sobre os arquivos alterados.
2. Ver no navegador (build de produção) nas três larguras.
3. Conferir contraste e teclado com `chrome-devtools-mcp:a11y-debugging`.
