# Design

Versão 3.0: um rubi em 3D atravessa o site, sobre branco, preto e rubi `#D00C50`. Tudo é cortado em ângulo, como a pedra. Decisões e motivos em `docs/adr/0009-rubi-webgl.md`. Todos os valores vivem em `src/styles/tokens.css`; este arquivo só os documenta. Há um tema só: não existe tema escuro nem botão de tema.

## Paleta

| Token (classe Tailwind)         | Valor                       | Uso                                                                                                                                                              |
| ------------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bg`                            | `#ffffff`                   | Fundo                                                                                                                                                            |
| `fg`                            | `#000000`                   | Texto e bordas fortes                                                                                                                                            |
| `muted`                         | `#55555c`                   | Texto de apoio (7,4:1 sobre branco)                                                                                                                              |
| `line`                          | `#d9d9de`                   | Divisórias                                                                                                                                                       |
| `surface-2`                     | `#f1f0ee`                   | Chão claro dos capítulos `surface` e dentro da caixa da história                                                                                                 |
| `ruby`                          | `#d00c50`                   | Rubi fixo, igual em qualquer capítulo                                                                                                                            |
| `accent`                        | `ruby`                      | Destaque: link, botão, foco. Vira branco no capítulo rubi                                                                                                        |
| `accent-strong`                 | `#900c3e`                   | Mouse sobre o que já é rubi                                                                                                                                      |
| `on-accent`                     | `#ffffff`                   | Texto sobre rubi (5,4:1)                                                                                                                                         |
| `glass-ruby-*`, `glass-clear-*` | por capítulo                | Vidro do botão principal e do secundário: corpo, fio de luz, espessura, luz que sai, luz do ponteiro. O texto tem pelo menos 4,5:1 com o mouse em qualquer ponto |
| `box-*`                         | preto e claro, por face     | Caixa da história (`story.css`)                                                                                                                                  |
| `lens-*`                        | branco e preto translúcidos | Lente do cursor                                                                                                                                                  |

- **Capítulos de cor própria** (`.tone-ink`, `.tone-ruby`, `.tone-surface`): redefinem os tokens para tudo que estiver dentro. Texto, linha, foco e botão já saem com o contraste certo; o componente não sabe em que fundo está.
- Rubi sobre preto só em forma ou texto grande (3,9:1). Texto pequeno em rubi só sobre branco.
- **Cor literal** só em `tokens.css`, no espelho de `src/lib/og.ts` (imagem de compartilhamento) e nos SVGs de diagrama, que não enxergam variáveis CSS.
- `--duration-fast` 150 ms, `--duration-base` 250 ms, `--ease-out-expo` (`cubic-bezier(0.16, 1, 0.3, 1)`).

## Tipografia

- **Geologica** (OFL) em tudo, auto-hospedada, peso 400–800, `font-display: swap`. Subconjunto em `src/assets/fonts/`, gerado por `npm run fonts:subset`.
- **JetBrains Mono** só em `code` e `pre` dos estudos de caso; a home não a baixa.
- A home baixa no máximo 52 KB de fonte. `npm run audit:fonts` confere os glifos; símbolo fora da fonte vira SVG inline.
- `Geologica Fallback` tem as métricas ajustadas: a troca de fonte não empurra o texto (CLS).
- Letra gigante (`.giant`): nome no topo, "Projetos", "Trajetória", "Contato" e as palavras da história. É parte do cenário: aparece refratada dentro do rubi e, quando ele passa por cima, ganha um contorno fino na frente.
- Título de capítulo e de página: `Title.astro`, `clamp(2.5rem, 5.6vw, 5.25rem)`, peso 700. Corpo de 16 a 20 px; estudo de caso em 18 px. Texto corrido até ~70 caracteres por linha.

## Forma e espaçamento

- **Lapidado:** cantos cortados em ângulo com `faceted` (`corner-shape: bevel`; onde o navegador não conhece, um canto redondo discreto). O chão de cada capítulo tem o topo cortado como a coroa da pedra (`--cut`) e cobre o fim do anterior.
- Sem sombra e sem degradê na interface: sombra e luz são do rubi.
- **Capa de projeto é a exceção:** usa a identidade do próprio projeto (cores, letra, cantos e sombras), 1440 × 900. Fontes e cores ficam só em `scripts/covers/`.
- Margem lateral `page-x`, topo das páginas internas `page-top`, respiro vertical `section-y`. Sem `max-w` de página.
- Alvo mínimo de 40 px (botões de ação 48 px).

### Andares

De trás para a frente, dentro do `<main>`: chão do capítulo, página (letras gigantes), rubi, e o que se lê e se clica (`.front`). O capítulo não pode criar contexto de empilhamento (`transform`, `opacity` ou `z-index` nele), senão o rubi não passa no meio.

## Home

Sete capítulos, nesta ordem. Entre parênteses, o chão.

1. **Topo** (branco): nome completo gigante no `h1`, rubi no meio, cargo, "Ver projetos" e o CV (ou "Falar comigo" enquanto não houver arquivo).
2. **Sobre mim** (preto): rubi de um lado, texto do outro.
3. **Projetos** (branco): uma linha grande por projeto, com a capa dele e sem rubi. Vêm antes da história para quem tem pressa ver o trabalho na terceira tela.
4. **Da ideia ao projeto** (claro → rubi → branco → preto): a história do rubi, abaixo. No fim a pedra sai das mãos do boneco e desce para Stack.
5. **Stack** (rubi): cada área com título, uma frase e os nomes em texto. Sem ícones (LCP); o link leva à lista completa do Sobre.
6. **Trajetória** (claro): as experiências mais recentes e, com o PDF em `public/`, o CV. A pedra fica no título, com sombra fraca, e não passa por cima da lista.
7. **Contato** (preto): e-mail, formulário e WhatsApp, com a pedra acesa e o boneco ao lado. Ele acena ao chegar (3,2 s) e quando o ponteiro ou o toque passa nele; cabeça e olhos seguem o ponteiro. Até o 3D ligar, e com movimento reduzido, é uma imagem dele acenando.

### História do rubi

A página desce e os quadros andam para o lado (`StoryChapter.astro`, `story.css`, `src/scripts/story.ts`). O tempo de tudo vem de uma função só, `src/lib/storyline.ts`: rolar de volta desfaz a história.

| Quadro              | O que acontece                                                           |
| ------------------- | ------------------------------------------------------------------------ |
| Você teve uma ideia | A caixa "sua ideia" cai no lugar, fechada                                |
| Eu recebi           | As abas abrem e a pedra bruta sobe                                       |
| Aí eu lapido        | Cada pedaço de rolagem tira um plano da casca; a pedra vira a cada corte |
| E ela brilha        | Fundo preto: a pedra pronta cresce, gira e acende                        |

Quem conduz é o boneco do Gustavo, à direita, com os pés no rodapé e cerca de 80% da altura da tela (52% no celular): pega a caixa, tira a pedra, lapida e ergue o rubi. A caixa é clara com letra rubi, para aparecer nos quatro fundos. Se o arquivo dele não carregar, ficam a caixa em CSS e a pedra. Sem script ou com movimento reduzido, a seção é uma lista de quatro passos com imagens paradas.

## Ícone

O rosto do boneco piscando, no octógono rubi. Até 48 px (`public/favicon.ico`) o corte é mais fechado e o arco do olho, mais grosso; acima disso, `icon-192.png` e `apple-touch-icon.png` (quadrado cheio, o celular arredonda).

## Outras páginas

| Página              | Estrutura                                                                                                                                                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/projetos`         | Título, filtro, projetos em cartões com a capa                                                                                                                                                                                                 |
| Estudo de caso      | Abertura preta com título, links e dados de um lado e a capa do outro; corpo com o título da parte na margem e o texto ao lado (no celular, um embaixo do outro); "Próximo projeto" rubi                                                       |
| `/sobre`            | Abertura preta com o rubi e a ficha (quem sou, onde moro, trabalho, estudo e foco, `Facts.astro`); "Como eu trabalho" em quatro passos com a frase no fim (`HowIWork.astro`); trajetória, idiomas, cursos e stack completa com ícones e níveis |
| `/contato`          | Abertura rubi com a pedra; formulário de linha única, Turnstile claro; e-mail, GitHub e WhatsApp com o símbolo na peça preta de cantos cortados e a seta de link, sem sublinhado (`LinkFace.astro`)                                            |
| `/agora`, `/en/now` | Título, data da atualização e blocos Estudando, Construindo e Lendo, até 3 itens cada (o vazio não aparece); fora do menu, com link no rodapé e na paleta                                                                                      |
| 404                 | Abertura rubi com a pedra                                                                                                                                                                                                                      |
| Privacidade         | Só texto                                                                                                                                                                                                                                       |

Cabeçalho: barra branca flutuante com nome, menu, troca de idioma e ⌘K. Sai na descida e volta na subida; com o foco dentro dela, não sai. Diagramas de arquitetura: fundo branco, traço preto, rubi só no elemento principal.

## Botões

- **Vidro** (`.glass-button`, `src/styles/glass.css`): rubi para a ação principal, claro (`data-glass="clear"`) para a secundária; no capítulo rubi, as cores se invertem. A luz entra pelo lado do ponteiro e sai acesa pelo lado oposto; o claro acende em rubi onde o mouse está.
- Com mouse (`src/scripts/glass.ts`): a página entorta na beirada do vidro claro (o rubi é quase opaco: não apareceria e custaria quadros), o botão cede até 5 px para quem chega a 34 px, cresce 2% e o clique solta uma onda de luz. No toque fica o vidro parado, com o afundar do clique.
- A refração (`refract.ts`, `src/lib/glass.ts`) é um filtro SVG por tamanho de botão e só existe no Chromium; nos outros navegadores ficam brilho, espessura e fundo embaçado. O texto nunca passa pelo filtro. Origem e licença em `THIRD_PARTY.md`.
- `prefers-reduced-transparency`: peça sólida e lente sem refração. `forced-colors`: borda do sistema.
- Cantos cortados, como as facetas do rubi (escolha do Gustavo, 24/12/2026). O formato fica em `--glass-corner` e `--glass-cut`.
- `pressable`: `scale` 0,97 em `:active`, 150 ms.
- Foco visível em tudo: contorno `focus`; em "Próximo projeto", o título sublinhado.

## Stack

- No Sobre (`StackSection.astro`): seis áreas em lista, ícone monocromático do sprite externo (`TechIcon.astro`) e nível em três barras (`LevelBars.astro`: cheia sólida, vazia só contorno; em `forced-colors` também se distinguem), com texto oculto e legenda visível.
- Na home (`StackChapter.astro`): as mesmas áreas e nomes, em texto corrido.
- Entra o que tem `showInStack` em `src/content/stack.json`.

## Movimento

- O movimento responde a mouse, arrasto, rolagem, clique, foco ou envio. Sozinho, só o acender do rubi enquanto ele carrega.
- Na página, só `transform`, `translate`, `scale` e `opacity`. Exceções: forma da lente do cursor (elemento fixo, fora do fluxo) e a luz do botão de vidro (variáveis registradas).
- A primeira pintura já mostra tudo: nada de texto fica invisível esperando rolagem ou JS.
- Lenis, cursor e rubi vêm num pacote que baixa depois da primeira pintura (`boot.ts` → `experience.ts`). Sem ele, a página fica como veio do HTML.
- `prefers-reduced-motion: reduce`: o pacote não baixa. Rolagem nativa, sem cursor próprio, imagens paradas do rubi, história em lista. O reset de `global.css` não alcança animação de scroll, view transition nem JS: cada efeito desliga sozinho.
- Hover só com mouse: `hover-fine:`.
- Animação de scroll em propriedades longas (`animation-name`, `animation-timeline`), nunca no atalho `animation` (o minificador gera valor que o Chrome rejeita).
- Valor dinâmico pelo CSSOM (`style.setProperty`); a CSP não aceita `style=""`.

| Efeito                  | Onde                      | Como                                                                                                                          | Movimento reduzido / sem placa de vídeo |
| ----------------------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Rubi                    | Home, Sobre, Contato, 404 | WebGL2; vai de parada em parada com a rolagem. O ponteiro é a luz, arrastar gira, clicar acende                               | Imagem parada / igual                   |
| Carregamento            | Onde há rubi              | A pedra acende de baixo para cima e a plaquinha "Lapidando o rubi…" aparece se demorar. Dá para rolar                         | Não aparece                             |
| História do rubi        | Home                      | Quadros para o lado com `sticky` e `translate`; caixa em CSS 3D                                                               | Lista / anda, com imagem no lugar do 3D |
| Contorno das letras     | Home                      | Fio branco na frente do rubi, só onde ele cobre a letra gigante                                                               | Não existe                              |
| Rolagem suave           | Site todo                 | Lenis; âncoras deslizam, descontam o cabeçalho e levam o foco. Shift + roda e áreas com rolagem própria ficam com o navegador | Nativa / no toque, nativa               |
| Cabeçalho               | Site todo                 | Sai na descida, volta na subida (`header.ts`)                                                                                 | Fica parado no topo                     |
| Botão de vidro          | Site todo                 | Luz, ímã e onda do clique em `glass.ts`; ver Botões                                                                           | Vidro parado                            |
| Cursor próprio          | Site todo, com mouse fino | Ver abaixo                                                                                                                    | Não existe                              |
| Linha do tempo          | Sobre                     | A linha cresce e os pontos acendem com `animation-timeline: view()`                                                           | Desenho pronto                          |
| Transição entre páginas | Site todo                 | `@view-transition`, 250 ms; o cabeçalho fica parado e a capa de `/projetos` vira a do estudo (ADR 0005)                       | Sem transição                           |
| Mensagem enviada        | Formulário                | Confirmação (`role="status"`) entra em 250 ms (`@starting-style`); erro não anima                                             | Aparece na hora                         |

### Cursor próprio

`src/scripts/cursor.ts` e `src/lib/cursor.ts`, só com `hover: hover` e `pointer: fine`. O ponto rubi é o ponteiro, sem atraso; atrás dele vem uma lente de vidro com mola, que entorta a página na beirada, estica até 20% quando corre e toma a forma do que está embaixo. É `aria-hidden`, não recebe eventos e some com a paleta aberta e em cima de quadro de outro site (Turnstile). Em `forced-colors` vale a seta do sistema.

| O que está embaixo      | Lente                                                         |
| ----------------------- | ------------------------------------------------------------- |
| Nada                    | Gota de 44 px                                                 |
| Letra gigante           | Lupa de 136 px, que aumenta e separa as cores na beirada      |
| Botão de vidro          | Toma a forma do botão e some: a luz continua dentro dele      |
| Link com fundo ou borda | Contorno a 5 px, com os mesmos cantos (o cortado sai cortado) |
| Link de texto           | Pílula em volta das letras, sem entortar o meio               |
| Capa de projeto         | Pílula leitosa com "Ver estudo de caso" (`data-cursor-cover`) |
| Rubi                    | Lupa de 92 px, com "Arraste" embaixo (`data-cursor-label`)    |
| Campo de texto          | Some: fica o cursor do sistema                                |

Fora, por decisão: três ou mais objetos 3D, GSAP, Three.js, `mix-blend-mode` (branco invertido sobre rubi vira verde), fade-in a partir de invisível, tema escuro e `<ClientRouter />`.

## Limites que o CI confere

LCP < 1,5 s, CLS < 0,05, Performance ≥ 95, Acessibilidade e SEO 100, JS da home ≤ 130 KB gzip (contando o pacote de movimento), movimento ≤ 55 KB gzip, fontes da home ≤ 52 KB. O Lighthouse e o Playwright rodam sem placa de vídeo: medem a página com as imagens paradas (ADR 0009).
