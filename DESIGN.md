# Design

Visual branco: fundo branco, letra preta, rubi `#D00C50`, nome gigante no topo e carrossel curvo de projetos. Decisões e motivos em `docs/adr/0007-visual-branco-e-carrossel.md`; spec em `docs/superpowers/specs/2026-12-16-visual-branco-design.md`. A home em capítulos está em `docs/adr/0008-home-em-capitulos.md`. Todos os valores vivem em `src/styles/tokens.css`; este arquivo só os documenta. Há um tema só: não existe tema escuro nem botão de tema.

## Paleta

| Token (classe Tailwind) | Valor     | Uso                                                           |
| ----------------------- | --------- | ------------------------------------------------------------- |
| `bg`                    | `#ffffff` | Fundo                                                         |
| `fg`                    | `#000000` | Texto, bordas fortes, bloco do Lumina                         |
| `muted`                 | `#55555c` | Texto de apoio (7,4:1 sobre branco)                           |
| `line`                  | `#d9d9de` | Divisórias e tracejados                                       |
| `accent`                | `#d00c50` | Bloco do topo, botão principal, capas ausentes, contato, foco |
| `surface-2`             | `#F1F0EE` | Fundo do capítulo da Stack                                    |
| `ruby`                  | `#d00c50` | Rubi fixo, para o que não pode virar branco no capítulo rubi  |
| `cursor-edge`           | `#ffffff` | Anel do cursor, com contorno `cursor-shade` (preto a 12%)     |
| `accent-strong`         | `#900c3e` | Mouse sobre o que já é rubi                                   |
| `on-accent`             | `#ffffff` | Texto sobre rubi (5,4:1)                                      |
| `focus`                 | `accent`  | Anel de foco (branco dentro de `.on-ink` e `.on-accent`)      |

- **Blocos de cor própria:** `.on-ink` (preto), `.on-accent` (rubi) e `.on-surface-2` (cinza `#f1f0ee`, token `surface-2`) redefinem os tokens para tudo o que está dentro. Dentro deles só valem estes tokens.
- **Capítulos da home:** cada seção leva `data-chapter` (`paper`, `ink`, `accent` ou `surface-2`). Sem movimento pinta o próprio fundo; com movimento as seções ficam transparentes, o `body` troca de cor em 0,3 s pelo capítulo que cruza 55% da janela e os tokens acompanham (no capítulo rubi, `accent` vira branco).
- **Seleção de texto:** inverte a cor. Sobre claro, fundo rubi e texto branco; sobre preto ou rubi, fundo branco e texto preto (`--sel-bg`, `--sel-fg`).
- **Rubi sobre preto dá 3,9:1:** só forma ou texto grande, nunca texto pequeno. O rubi aparece em poucos lugares e em áreas grandes; não pinta palavra solta em título.
- **Cor não é o único meio** (WCAG 1.4.1): o nível da stack tem barras com contorno e texto oculto; o erro de formulário tem ícone, texto e borda grossa.
- **Cor literal** só em `tokens.css`, no espelho de `src/lib/og.ts` (imagem de compartilhamento), no de `src/lib/motion.ts` (o GSAP precisa de cor concreta para interpolar; um teste compara com `tokens.css`) e nos SVGs de diagrama, que não enxergam variáveis CSS (ADR 0007 e 0008).
- `--duration-fast` 150 ms, `--duration-base` 250 ms, `--ease-out-expo` (`cubic-bezier(0.16, 1, 0.3, 1)`). `--radius-card` e `--radius-control` valem 0.

## Tipografia

- **Archivo** (OFL) em tudo, auto-hospedada, `font-display: swap`. Dois arquivos em `src/assets/fonts/`, gerados do `@fontsource-variable/archivo` por `npm run fonts:subset`:
  - `archivo-latin-wght-400-800.woff2`: texto, peso 400–800, largura fixa;
  - `archivo-nome-wdth-62-125.woff2`: só as letras de "GustavoFranç", peso 800, eixo de largura aberto. Vale para `--font-name`, no nome do topo e no "França" do contato.
- **JetBrains Mono** só em `code` e `pre` dos estudos de caso (`--font-code`); a home não a baixa.
- A home baixa no máximo 52 KB de fonte (`npm run audit:fonts` confere os glifos; símbolo fora da fonte vira SVG inline). Peso fora de 400–800 ou caractere novo exige gerar de novo (ADR 0003).
- Fallback com métricas ajustadas (`Archivo Fallback`, em `global.css`): a troca de fonte não empurra o texto (CLS).
- Títulos de seção e de página: `font-extrabold`, `tracking-[-0.03em]`, `leading-[0.92]`, `text-balance`, tamanho fluido `clamp(2.5rem, 5.4vw, 5rem)` (`SectionTitle`). Corpo: `text-base` a `text-xl`. Texto corrido até ~70 caracteres por linha.

## Forma e espaçamento

- Cantos retos, sem sombra, sem degradê. A única forma redonda é o cursor próprio, que fica reto em volta de elemento reto. Cartão deixou de ser padrão: projeto é linha grande com capa; seção é faixa com divisória (`line`).
- **Capa de projeto é a exceção:** usa a identidade do próprio projeto (cores, letra, cantos e sombras do código dele), 1440x900, com o nome e a tela principal nos 540 px de cima (o estudo de caso corta o resto em tela larga; no Checkpoint o nome fica embaixo e é a marca que ocupa o alto). Fontes e cores ficam só em `scripts/covers/`; o site não as carrega.
- Margem lateral da página: `page-x` (`clamp(1rem, 3.4vw, 3.25rem)`), a mesma do cabeçalho, do rodapé e do carrossel. Sem `max-w` de página.
- Respiro vertical: `section-y` (`clamp(4rem, 9vw, 8rem)`). Duas seções `section-y` seguidas dividem o respiro (a segunda perde o `padding-top`).
- Alvo mínimo de 40 px (botões de ação 48 px). `body` com `overflow-x: clip`.

## Home

Nove capítulos, nesta ordem. Entre parênteses, o fundo. Cabeçalho preso no topo em todas as páginas; na home com movimento ele copia as cores do `body`.

1. **Topo** (branco): nome completo no `h1` (leitor de tela e busca); "Gustavo" gigante é a parte visual, cruzando o bloco rubi. Com mouse, o bloco segue o ponteiro e as letras sob ele alargam e ficam brancas. A primeira pintura já sai completa em HTML e CSS. Selo "disponível para oportunidades" em texto simples. Botões "Ver projetos" (`#projetos`) e "Falar comigo". O bloco recebe a foto quando houver arquivo em `src/assets/`; sem ele, é liso.
2. **Carrossel de projetos** (branco; `ProjectCarousel.astro`, `src/scripts/carousel/`): lê todos os projetos de `src/content/projects/` na ordem de `order`. A base é a lista real de projetos em HTML (link, texto, imagem, rolando na horizontal). Com WebGL 2 em GPU de verdade, a cena curva entra por cima, presa com `position: sticky`, e a rolagem normal gira o carrossel (meia tela por projeto, no máximo 300 svh, uma parada por projeto). Vidro liso nas bordas (a imagem se curva de leve, com prisma); o projeto do centro fica sempre limpo. Também: arrastar, setas do teclado, botões, clique no vizinho, link "Pular projetos". Um projeto: sem setas. Dois: para nas pontas. Três ou mais: dá a volta. Só o centro e os vizinhos baixam imagem. Sem WebGL, sem GPU (renderizador por software) ou qualquer falha: `data-carousel-flat`, a seção não prende e a lista continua. Movimento reduzido e tela baixa demais são decididos pelo CSS (`carousel.css`, `prefers-reduced-motion: no-preference and min-height: 540px`): a lista continua valendo; com GPU e movimento reduzido a cena liga, só não prende. Teto do chunk: 6 KB gzip (`npm run budget`).
3. **Em números** (branco; `Numbers.astro`): os itens de `metrics` com `highlight: true` de todos os projetos, na ordem de `order`: número grande (`tracking` -0.04em), rótulo, nota e link para o estudo de caso. Item com `todo` some com `PUBLIC_HIDE_DRAFTS`. Hoje: 441 testes (95% de cobertura, Lumina), 381 testes (98%) e p95 de 3,5 ms com cache (Checkpoint). Os valores moram no frontmatter dos projetos.
4. **Por dentro do Lumina** (preto): bloco `.on-ink`, de ponta a ponta, com as camadas em 3D (ADR 0006).
5. **Como eu trabalho** (rubi): quatro princípios em linhas largas numeradas 01–04, no padrão da Stack, sem cartão (`about.json` › `principles`).
6. **Stack** (cinza `surface-2`): duas faixas com os nomes das tecnologias (`StackStrips.astro`, decorativas) e, abaixo, as linhas numeradas, sem cartão (ver abaixo).
7. **Trajetória** (branco): as três experiências mais recentes, em linhas com a linha do tempo.
8. **Frase-manifesto** (rubi): uma frase em letra grande (`about.json` › `manifesto`), na escala dos títulos de seção, com palavras que acendem com a rolagem.
9. **Contato** (preto): `.on-ink` com "Falar comigo", e-mail e "França" gigante em rubi.

## Outras páginas

| Página              | Estrutura                                                                                                                                                                  |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/projetos`         | Título gigante; filtro; projetos em linhas grandes com capa (um por linha no celular, dois no computador); arquivo                                                         |
| Estudo de caso      | Título gigante, dados em uma linha, links, capa de ponta a ponta (16:10, limitada a `min(70svh, 720px)`, `object-top`), texto em coluna de leitura, "Próximo projeto" rubi |
| `/sobre`            | Título gigante, trajetória em linhas, idiomas, cursos, stack completa com ícones                                                                                           |
| `/contato`          | Formulário com campos largos de linha única e botão rubi; Turnstile claro; links diretos; privacidade                                                                      |
| `/agora`, `/en/now` | Título gigante, data da atualização e três blocos de 1 a 3 itens; fora do menu, com link no rodapé e na paleta                                                             |
| 404 e privacidade   | Só a identidade                                                                                                                                                            |
| Compartilhamento    | Imagem branca, nome em Archivo e bloco rubi, uma por página (`src/lib/og.ts`)                                                                                              |

Diagramas SVG de arquitetura: fundo branco, traço preto, rubi só no elemento principal. Telas de produto não são recoloridas. Cabeçalho: "Gustavo França", menu, troca de idioma e ⌘K. Rodapé: uma linha com privacidade, GitHub e Agora/Now.

## Botões

- Primário: fundo `accent`, texto `on-accent`, hover `accent-strong`. Contorno: borda `fg` de 2 px, hover invertendo (`bg-fg text-bg`). Sobre rubi: fundo `on-accent`, texto `accent`.
- Utilitário `pressable`: `scale` 0,97 em `:active`, 150 ms.
- Foco visível: contorno `focus` de 2 px (4 px nas faixas grandes).

## Stack

Componente único, `StackSection.astro`, na home e no Sobre/About.

- Título `h2` "Com o que eu trabalho" e legenda dos níveis à direita (desce no celular). Seção `#stack`.
- Áreas em lista ordenada: número `01`…`05` (decorativo), título `h3`, frase curta e tecnologias em linha, com borda `line` entre as áreas. Número fica `accent` com o mouse na linha.
- **Nível:** três barras de alturas crescentes (`LevelBars.astro`); cheia = sólida em `accent`, vazia = só contorno em `muted`. Em `forced-colors` a cheia é `CanvasText` e a vazia só contorno, então o nível não depende da cor. Cada item tem o texto oculto "(nível: avançado)" e a legenda mostra os três.
- Itens são texto simples (nada é clicável); "usado em" vai no `title`.
- Home: sem ícones (LCP) e com o link "Ver stack completa" para `#stack` do Sobre. Sobre: ícones monocromáticos do sprite externo (`TechIcon.astro`, `src/pages/icons/[file].svg.ts`).
- Entra o que tem `showInStack` em `src/content/stack.json`; o resto continua no arquivo para os projetos usarem como etiqueta.

## Movimento

- O movimento responde a mouse, arrasto, rolagem, clique, foco ou envio. A única coisa que começa sozinha é a entrada curta do nome no carregamento.
- Só `transform` e `opacity`, com **três exceções**: a largura (`font-stretch`) das letras do nome (ADR 0007); a cor de fundo e do texto do `body` na troca de capítulo; e `width`, `height` e `border-radius` do cursor, um elemento fixo fora do fluxo (ADR 0008).
- Nada fica invisível esperando rolagem ou JS: o que acende ou aparece parte de opacidade ≥ 0,15 e legível. Nos capítulos rubi presos (princípios e manifesto) o piso é 0,7, que dá 3:1 em letra grande; a frase pequena dos princípios não esmaece.
- GSAP (core e ScrollTrigger) e Lenis vivem em `src/scripts/motion/`, num chunk que baixa depois do `load`. Sem ele, a página fica como veio do HTML.
- `prefers-reduced-motion: reduce`: o chunk não baixa (sem Lenis, seções presas nem cursor), nome parado sem entrada, carrossel sem prender e sem deslizar, scroll-driven desligado, fundos fixos por seção. O reset de `global.css` não alcança animação de scroll, view transition nem JS: cada efeito desliga sozinho.
- Hover só com mouse: variante `hover-fine:` (`(hover: hover) and (pointer: fine)`).
- Animação de scroll em propriedades longas (`animation-name`, `animation-timeline`…), nunca no atalho `animation` (o minificador gera valor que o Chrome rejeita).
- Valores dinâmicos pelo CSSOM (`style.setProperty` ou GSAP); a CSP não aceita `style=""`.

| Efeito                  | Onde                            | Como                                                                                                                                                                            | Movimento reduzido / toque                                |
| ----------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Entrada do nome         | Topo da home                    | As sete letras sobem em sequência (`translateY`), em CSS puro; a última termina em 0,74 s. Sem `opacity`: o nome é o LCP                                                        | Sem entrada / igual                                       |
| Nome que alarga         | Topo da home                    | Bloco rubi segue o mouse (`translate`); letras sob ele alargam (`font-stretch`) e ficam brancas. `heroName.ts`                                                                  | Parado na posição inicial / igual                         |
| Saída do nome           | Topo da home                    | `.hero-stage` sobe, encolhe e esmaece com `view()` do `.hero` (`hero-exit`)                                                                                                     | Parado                                                    |
| Rolagem suave           | Site todo                       | Lenis; âncoras deslizam, descontam o cabeçalho e levam o foco. Paleta ⌘K, `pre` e blocos roláveis ficam com a rolagem deles; Shift + roda também                                | Rolagem nativa / no toque, nativa (`syncTouch` desligado) |
| Cor por capítulo        | Home                            | `body` troca fundo e texto em 0,3 s; cabeçalho, seleção, cursor e barra de leitura acompanham (`chapters.ts`)                                                                   | Cor fixa por seção / igual                                |
| Seções presas           | Lumina, princípios, manifesto   | Presas abaixo do cabeçalho por 0,8, 1,5 e 1 tela, com um respiro no fim. Só se o conteúdo couber e a largura for ≥ 768 px. Princípios e palavras acendem de 0,7 a 1, um por vez | Nada prende / não prende abaixo de 768 px                 |
| Camadas do Lumina       | "Por dentro do Lumina"          | Quatro placas 3D abrem só com `transform` (ADR 0006): pelo ScrollTrigger quando a seção prende, por `animation-timeline` quando não                                             | Abertas e paradas / `animation-timeline`                  |
| Contador                | Em números                      | Conta de 0 ao valor em 1,2 s, uma vez, quando o número entra. O HTML e o `aria-label` têm o valor final                                                                         | Valor final / igual                                       |
| Faixas da stack         | Stack (home)                    | Duas linhas andam em sentidos opostos com a rolagem (`translateX` até 25%)                                                                                                      | Paradas / igual                                           |
| Entrada do contato      | Contato                         | O título sobe 40 px de opacidade 0,15, uma vez; "França" desliza da direita com a rolagem                                                                                       | Parados / igual                                           |
| Frase-manifesto         | Home, antes do Contato          | Presa: a própria palavra acende. Sem prender: `::after` com `content: attr(data-word) / ""` sobre a palavra esmaecida, `opacity` 0 → 1 com a `view()` dela                      | Frase inteira em `fg` / sem prender                       |
| Cursor próprio          | Site todo, com mouse fino       | Ver abaixo                                                                                                                                                                      | Não existe                                                |
| Seleção de texto        | Site todo                       | Cor invertida: sobre claro, fundo rubi e texto branco; sobre preto ou rubi, fundo branco e texto preto. Não é animação                                                          | Igual / igual                                             |
| Cabeçalho fixo          | Site todo                       | `position: sticky`; na home com movimento copia fundo e texto do `body`                                                                                                         | Preso, branco / igual                                     |
| Carrossel curvo         | Home                            | WebGL à mão sobre rolagem `sticky`; vidro nas bordas (ADR 0007). Setas, botões e vizinho rolam pelo Lenis                                                                       | Troca sem deslizar e sem prender / lista, se sem GPU      |
| Sublinhado do menu      | Cabeçalho                       | `::after` de 1 px em `accent`, `scale-x` 0 → 1, 250 ms; sempre cheio na página atual (`aria-current`)                                                                           | Aparece sem transição / só a página atual                 |
| Zoom da capa            | Linha de projeto (`/projetos`)  | `scale` 1,03 na capa dentro de moldura com `overflow: hidden`, 250 ms; também no foco                                                                                           | Sem zoom / sem zoom                                       |
| Linha do tempo acende   | Mini trajetória (home) e Sobre  | Linha `accent` cresce com `scaleY` (`animation-timeline: view()`); cada ponto acende (`opacity`)                                                                                | Desenho de sempre / igual                                 |
| Barra de leitura        | Estudos de caso e home          | 4 px no topo, `accent`, `scaleX` com `scroll(root)`; na home some (`opacity`) com o carrossel preso; no capítulo rubi fica branca                                               | Não aparece                                               |
| Foco na lista           | Lista de projetos (`/projetos`) | Com mouse sobre um cartão ou link em foco por teclado, os outros apagam para `opacity` 0,45 e voltam com 100 ms de atraso; itens escondidos pelo filtro não contam              | Não apaga                                                 |
| Transição entre páginas | Site todo                       | `@view-transition { navigation: auto }`: crossfade de 250 ms; o cabeçalho fica parado (`site-header`)                                                                           | Sem transição                                             |
| Capa do projeto         | `/projetos` → estudo de caso    | Capa com o link em foco e moldura do estudo levam `view-transition-name: project-cover` (ADR 0005). Na home não há: a imagem está dentro do WebGL                               | Sem transição                                             |
| Clique nos botões       | Botões de ação, envio e filtro  | `pressable`: `scale` 0,97 em `:active`                                                                                                                                          | Não encolhe                                               |
| Mensagem enviada        | Formulário de contato           | Confirmação (`role="status"`) sobe 4 px e aparece em 250 ms (`@starting-style`); o erro não transiciona                                                                         | Aparece na hora                                           |

### Cursor próprio

`src/scripts/motion/cursor.ts`, só com `hover: hover` e `pointer: fine`. A seta do sistema continua. O anel segue a seta com atraso de 0,25 s e muda de forma em 0,35 s; é `aria-hidden` e não recebe eventos.

| O que está embaixo                      | Anel (borda branca de 2 px)                                                                                         | Centro                                                              |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Nada (repouso)                          | Círculo de 34 px                                                                                                    | Ponto rubi de 8 px com filete branco de 1,5 px                      |
| Botão ou link com fundo ou borda        | Contorno do elemento a 6 px, com os mesmos cantos (reto fica reto, redondo fica concêntrico), parado no centro dele | Borda rubi de 1,5 px colada por dentro da branca, sem preenchimento |
| Link de texto                           | Pílula em volta das letras: + 24 px na largura e + 18 px na altura, raio de até 24 px, puxada até 3 px para o mouse | A mesma borda rubi                                                  |
| Capa central do carrossel (cena ligada) | Círculo de 88 px                                                                                                    | Círculo rubi de 72 px com "Ver" / "View"                            |
| Título (`h1`, `h2`)                     | Círculo de 76 px, opacidade 0,6                                                                                     | Ponto de 8 px                                                       |

Botão do mouse apertado: escala 0,85; em link ou botão, 0,97, junto com o `pressable`. Elementos vizinhos ficam a pelo menos 8 px (com caixa) ou 16 px (texto), para o anel não cobrir o do lado. Na área de clique estendida, fora do próprio link (linha de `/projetos`), o anel fica em repouso. No capítulo rubi, ponto e borda ficam brancos e o filete e o "Ver" ficam rubi. Some quando o mouse sai da janela e com a paleta ⌘K aberta. Dedo em tela de toque não o move.

Fora, por decisão: fade-in a partir de invisível, `mix-blend-mode` no cabeçalho (branco invertido sobre rubi vira verde), aurora, terminal do hero, pulso do selo, luz que segue o cursor no cartão, tema escuro, `<ClientRouter />` e Three.js.

## Limites que o CI confere

LCP < 1,5 s, CLS < 0,05, Performance ≥ 95, Acessibilidade e SEO 100, JS da home ≤ 130 KB gzip (contando o chunk de movimento), movimento ≤ 55 KB gzip, carrossel ≤ 6 KB gzip, fontes da home ≤ 52 KB. O `npm run lhci` headless mede a home em lista, sem a cena (ADR 0007).
