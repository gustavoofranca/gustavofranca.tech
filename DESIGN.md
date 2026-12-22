# Design

Visual branco: fundo branco, letra preta, rubi `#D00C50`, nome gigante no topo e carrossel curvo de projetos. Decisões e motivos em `docs/adr/0007-visual-branco-e-carrossel.md`; spec em `docs/superpowers/specs/2026-12-16-visual-branco-design.md`. Todos os valores vivem em `src/styles/tokens.css`; este arquivo só os documenta. Há um tema só: não existe tema escuro nem botão de tema.

## Paleta

| Token (classe Tailwind) | Valor     | Uso                                                           |
| ----------------------- | --------- | ------------------------------------------------------------- |
| `bg`                    | `#ffffff` | Fundo                                                         |
| `fg`                    | `#000000` | Texto, bordas fortes, bloco do Lumina                         |
| `muted`                 | `#55555c` | Texto de apoio (7,4:1 sobre branco)                           |
| `line`                  | `#d9d9de` | Divisórias e tracejados                                       |
| `accent`                | `#d00c50` | Bloco do topo, botão principal, capas sem tela, contato, foco |
| `accent-strong`         | `#900c3e` | Mouse sobre o que já é rubi                                   |
| `on-accent`             | `#ffffff` | Texto sobre rubi (5,4:1)                                      |
| `focus`                 | `accent`  | Anel de foco (branco dentro de `.on-ink` e `.on-accent`)      |

- **Blocos de cor própria:** `.on-ink` (preto), `.on-accent` (rubi) e `.on-surface-2` (cinza `#f1f0ee`, token `surface-2`) redefinem os tokens para tudo o que está dentro. Dentro deles só valem estes tokens.
- **Capítulos da home:** cada seção leva `data-chapter`. Sem movimento pinta o próprio fundo; com movimento o `body` troca de cor em 0,3 s pelo capítulo que cruza 55% da janela e os tokens acompanham (no capítulo rubi, `accent` vira branco).
- **Seleção de texto:** inverte a cor. Sobre claro, fundo rubi e texto branco; sobre preto ou rubi, fundo branco e texto preto (`--sel-bg`, `--sel-fg`).
- **Rubi sobre preto dá 3,9:1:** só forma ou texto grande, nunca texto pequeno. O rubi aparece em poucos lugares e em áreas grandes; não pinta palavra solta em título.
- **Cor não é o único meio** (WCAG 1.4.1): o nível da stack tem barras com contorno e texto oculto; o erro de formulário tem ícone, texto e borda grossa.
- **Cor literal** só em `tokens.css`, no espelho de `src/lib/og.ts` (imagem de compartilhamento) e nos SVGs de diagrama, que não enxergam variáveis CSS (ADR 0007).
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

- Cantos retos, sem sombra, sem degradê. Cartão deixou de ser padrão: projeto é linha grande com capa; seção é faixa com divisória (`line`).
- Margem lateral da página: `page-x` (`clamp(1rem, 3.4vw, 3.25rem)`), a mesma do cabeçalho, do rodapé e do carrossel. Sem `max-w` de página.
- Respiro vertical: `section-y` (`clamp(4rem, 9vw, 8rem)`). Duas seções `section-y` seguidas dividem o respiro (a segunda perde o `padding-top`).
- Alvo mínimo de 40 px (botões de ação 48 px). `body` com `overflow-x: clip`.

## Home

1. **Topo:** nome completo no `h1` (leitor de tela e busca); "Gustavo" gigante é a parte visual, cruzando o bloco rubi. Com mouse, o bloco segue o ponteiro e as letras sob ele alargam e ficam brancas. A primeira pintura já sai completa em HTML e CSS. Selo "disponível para oportunidades" em texto simples. Botões "Ver projetos" (`#projetos`) e "Falar comigo". O bloco recebe a foto quando houver arquivo em `src/assets/`; sem ele, é liso.
2. **Carrossel de projetos** (`ProjectCarousel.astro`, `src/scripts/carousel/`): lê todos os projetos de `src/content/projects/` na ordem de `order`. A base é a lista real de projetos em HTML (link, texto, imagem, rolando na horizontal). Com WebGL 2 em GPU de verdade, a cena curva entra por cima, presa com `position: sticky`, e a rolagem normal gira o carrossel (meia tela por projeto, no máximo 300 svh, uma parada por projeto). Vidro liso nas bordas (a imagem se curva de leve, com prisma); o projeto do centro fica sempre limpo. Também: arrastar, setas do teclado, botões, clique no vizinho, link "Pular projetos". Um projeto: sem setas. Dois: para nas pontas. Três ou mais: dá a volta. Só o centro e os vizinhos baixam imagem. Sem WebGL, sem GPU (renderizador por software) ou qualquer falha: `data-carousel-flat`, a seção não prende e a lista continua. Movimento reduzido e tela baixa demais são decididos pelo CSS (`carousel.css`, `prefers-reduced-motion: no-preference and min-height: 540px`): a lista continua valendo; com GPU e movimento reduzido a cena liga, só não prende. Teto do chunk: 6 KB gzip (`npm run budget`).
3. **Em números** (`Numbers.astro`): os itens de `metrics` com `highlight: true` de todos os projetos, na ordem de `order`: número grande (`tracking` -0.04em), rótulo, nota e link para o estudo de caso. Item com `todo` some com `PUBLIC_HIDE_DRAFTS`.
4. **Por dentro do Lumina:** bloco preto (`.on-ink`), de ponta a ponta, com as camadas em 3D (ADR 0006). É o único bloco escuro.
5. **Como eu trabalho:** quatro princípios em linhas largas numeradas 01–04, no padrão da Stack, sem cartão (`about.json` › `principles`).
6. **Stack:** linhas largas numeradas, sem cartão (ver abaixo).
7. **Trajetória:** as três experiências mais recentes, em linhas com a linha do tempo.
8. **Frase-manifesto:** uma frase em letra grande (`about.json` › `manifesto`), na escala dos títulos de seção, com palavras que acendem em rubi com a rolagem.
9. **Contato:** faixa preta (`.on-ink`) com "Falar comigo", e-mail e "França" gigante em rubi.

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

Diagramas SVG de arquitetura: fundo branco, traço preto, rubi só no elemento principal. Telas de produto não são recoloridas. Cabeçalho: "Gustavo França", menu, troca de idioma e ⌘K. Rodapé: faixa rubi com "França" gigante na home; nas outras páginas, só a linha com privacidade, GitHub e Agora/Now.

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

- Nada começa sozinho: o movimento responde a mouse, arrasto, rolagem, clique, foco ou envio.
- Só `transform` e `opacity`, com **uma exceção**: a largura (`font-stretch`) das sete letras do nome, num bloco de posição fixa que não empurra nada (ADR 0007).
- Conteúdo nunca começa escondido: nada de fade-in ao rolar.
- `prefers-reduced-motion: reduce`: nome parado, carrossel sem prender e sem deslizar, scroll-driven desligado. O reset de `global.css` não alcança animação de scroll, view transition nem JS: cada efeito desliga sozinho.
- Hover só com mouse: variante `hover-fine:` (`(hover: hover) and (pointer: fine)`).
- Animação de scroll em propriedades longas (`animation-name`, `animation-timeline`…), nunca no atalho `animation` (o minificador gera valor que o Chrome rejeita).
- Valores dinâmicos pelo CSSOM (`style.setProperty`); a CSP não aceita `style=""`.

| Efeito                  | Onde                            | Como                                                                                                                                                                                                                                        | Movimento reduzido / toque                           |
| ----------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Nome que alarga         | Topo da home                    | Bloco rubi segue o mouse (`translate`); letras sob ele alargam (`font-stretch`) e ficam brancas. `heroName.ts`                                                                                                                              | Parado na posição inicial / igual                    |
| Saída do nome           | Topo da home                    | `.hero-stage` sobe, encolhe e esmaece com `view()` do `.hero` (`hero-exit`)                                                                                                                                                                 | Parado                                               |
| Carrossel curvo         | Home                            | WebGL à mão sobre rolagem `sticky`; vidro nas bordas (ADR 0007)                                                                                                                                                                             | Troca sem deslizar e sem prender / lista, se sem GPU |
| Sublinhado do menu      | Cabeçalho                       | `::after` de 1 px em `accent`, `scale-x` 0 → 1, 250 ms; sempre cheio na página atual (`aria-current`)                                                                                                                                       | Aparece sem transição / só a página atual            |
| Zoom da capa            | Linha de projeto (`/projetos`)  | `scale` 1,03 na capa dentro de moldura com `overflow: hidden`, 250 ms; também no foco                                                                                                                                                       | Sem zoom / sem zoom                                  |
| Linha do tempo acende   | Mini trajetória (home) e Sobre  | Linha `accent` cresce com `scaleY` (`animation-timeline: view()`); cada ponto acende (`opacity`)                                                                                                                                            | Desenho de sempre / igual                            |
| Frase-manifesto         | Home, antes do Contato          | Cada palavra tem `::after` rubi com `content: attr(data-word) / ""` (alternativa vazia: fora do `innerText` e da busca, sem camada `aria-hidden`) sobre o texto `muted`; `opacity` 0 → 1 com a `view()` da palavra (`entry 100% cover 45%`) | Frase inteira em `fg`, sem camada                    |
| Barra de leitura        | Estudos de caso e home          | 4 px no topo, `accent`, `scaleX` com `scroll(root)`; na home a camada some (`opacity`) enquanto o carrossel está preso (`view()` da seção, range `contain`)                                                                                 | Não aparece                                          |
| Foco na lista           | Lista de projetos (`/projetos`) | Com mouse sobre um cartão ou link em foco por teclado, os outros apagam para `opacity` 0,45 (sem atraso) e voltam a 1 com 100 ms de atraso, para não piscar entre cartões; itens escondidos pelo filtro não contam                          | Não apaga                                            |
| Camadas do Lumina       | "Por dentro do Lumina"          | Quatro placas 3D abrem com `animation-timeline` da cena, só `transform` (ADR 0006)                                                                                                                                                          | Abertas e paradas                                    |
| Transição entre páginas | Site todo                       | `@view-transition { navigation: auto }`: crossfade de 250 ms; cabeçalho fixo (`site-header`)                                                                                                                                                | Sem transição                                        |
| Capa do projeto         | `/projetos` → estudo de caso    | Capa com o link em foco e moldura do estudo levam `view-transition-name: project-cover` (ADR 0005). Na home não há: a imagem está dentro do WebGL                                                                                           | Sem transição                                        |
| Clique nos botões       | Botões de ação, envio e filtro  | `pressable`: `scale` 0,97 em `:active`                                                                                                                                                                                                      | Não encolhe                                          |
| Mensagem enviada        | Formulário de contato           | Confirmação (`role="status"`) sobe 4 px e aparece em 250 ms (`@starting-style`); o erro não transiciona                                                                                                                                     | Aparece na hora                                      |

Fora, por decisão: fade-in de seções ao rolar, aurora, terminal do hero, pulso do selo, luz que segue o cursor no cartão, tema escuro, `<ClientRouter />` e bibliotecas de animação (GSAP, Three.js, Lenis).

## Limites que o CI confere

LCP < 1,5 s, CLS < 0,05, Performance ≥ 95, Acessibilidade e SEO 100, JS da home ≤ 80 KB gzip, carrossel ≤ 6 KB gzip, fontes da home ≤ 52 KB. O `npm run lhci` headless mede a home em lista, sem a cena (ADR 0007).
