---
paths:
  - "src/**/*.{astro,tsx,css}"
  - "DESIGN.md"
---

# Regras de estilo e design

A direção visual está decidida: **visual branco** (branco, preto e rubi, nome gigante e carrossel curvo; ver `DESIGN.md` e `docs/adr/0007-visual-branco-e-carrossel.md`). Ela não se renegocia em tarefa de implementação; mudança de direção volta para brainstorming.

## Tokens
- Toda cor, fonte, raio e duração de animação vem de `src/styles/tokens.css` (exposto ao Tailwind via `@theme`). **Nenhuma cor literal** (`#...`, `rgb()`) fora desse arquivo; exceções: o espelho em `src/lib/og.ts` e os SVGs de diagrama, que não enxergam variáveis (ADR 0007).
- Há um tema só (branco). Não existe tema escuro nem teste de tema no componente. Dentro de `.on-ink`, `.on-accent` e `.on-surface-2` valem só os tokens `bg`, `fg`, `muted`, `line`, `accent`, `accent-strong`, `on-accent` e `focus`.
- Rubi sobre preto só em forma ou texto grande (3,9:1). Texto pequeno em rubi só sobre branco.
- Token novo só com motivo, e registrado no `DESIGN.md`.

## Tailwind
- CSS fora de camada vence qualquer utilitário: regra global nova vai em `@layer` (`.on-ink` e `.on-accent` estão em `@layer base`). Exceção justificada: `section-y + section-y` em `global.css`.
- Classes utilitárias no markup; `@apply` só em estilos de conteúdo MDX (`prose`) e em casos raros justificados.
- Ordem de classes pelo `prettier-plugin-tailwindcss`.
- Classes condicionais com `clsx` + `tailwind-merge` (`cn()` em `src/lib/cn.ts`).
- Responsivo mobile-first. Testar em 360 px, 768 px e 1280 px. Nada de rolagem horizontal na página.
- Margem lateral da página: `page-x`; respiro vertical: `section-y`. Sem `max-w` de página.

## Forma
- Cantos retos, sem sombra, sem degradê. Cartão (borda e fundo) não é padrão: projeto é linha grande, seção é faixa com divisória.

## Tipografia
- Archivo em tudo (texto e nome, em dois arquivos); JetBrains Mono só em `code` e `pre` (`--font-code`). Nada de mono em rótulo, atalho ou tag.
- Fontes auto-hospedadas, com `font-display: swap`: subconjuntos em `src/assets/fonts/` gerados do `@fontsource-variable/*` (`npm run fonts:subset`), texto em peso 400–800. A home baixa no máximo 52 KB de fonte. Peso ou caractere novo: ampliar `scripts/subset-fonts.mjs` e gerar de novo; `npm run audit:fonts` confere os glifos. Símbolo fora das fontes (⌘, setas) vira SVG inline.
- Escala tipográfica no `DESIGN.md`; títulos com `text-wrap: balance`; texto corrido com no máximo ~70 caracteres por linha.

## Movimento
- Nada começa sozinho: só resposta a mouse, arrasto, rolagem, clique, foco e envio, e só os efeitos listados no `DESIGN.md` › Movimento (ADR 0004, 0005, 0006 e 0007).
- Só `transform` e `opacity` em animação. Única exceção: a largura (`font-stretch`) das letras do nome no topo (ADR 0007).
- `prefers-reduced-motion: reduce` → nome parado, carrossel sem prender e sem deslizar, conteúdo completo visível. O reset de `global.css` não alcança scroll-driven, view transition nem JS: cada efeito desliga sozinho.
- Conteúdo nunca começa com `opacity: 0` esperando JS ou scroll: a primeira pintura já mostra tudo. Exceção: mensagem que só existe depois de uma ação da pessoa (ADR 0005).
- A rolagem nunca é interceptada (sem `preventDefault` em `wheel`); o carrossel usa `position: sticky`. Sem WebGL, sem GPU ou com falha, a lista simples vale (ADR 0007).
- Hover dentro de `hover-fine:` / `(hover: hover) and (pointer: fine)`.
- Animação de scroll em propriedades longas (`animation-name`, `animation-timeline`…), nunca no atalho `animation`: o minificador gera um valor que o Chrome rejeita.
- `will-change` só durante o movimento, nunca permanente.
- Valor dinâmico pelo CSSOM (`style.setProperty`); nunca `style=""` (CSP).

## Componentes e padrões visuais
- Estado de foco visível em tudo que é clicável (`focus-visible`, com o token `focus`).
- Lista sem marcador (o preflight do Tailwind tira o `list-style` de toda `<ul>`/`<ol>`) leva `role="list"`: sem ele o VoiceOver/Safari deixa de anunciar a lista. O ESLint aceita esse papel em `ul`/`ol` (`eslint.config.js`).
- Ícones: `lucide` para interface, `simple-icons` para marcas de tecnologia. Sem emoji como ícone. Ícone de stack só na stack completa (Sobre/About; na home, não, por causa do LCP) e vem do sprite externo gerado no build (`TechIcon.astro` com `<use>`, `<symbol>` em `currentColor`, nunca traçado no HTML nem `style=""`); prática sem marca usa `lucide:<nome>` de `src/lib/genericIcons.ts`.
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
