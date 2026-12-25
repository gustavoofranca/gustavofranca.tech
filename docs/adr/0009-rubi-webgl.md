# 0009. Versão 3.0: um rubi em WebGL2 próprio conduz o site

- **Data:** 2026-12-24
- **Status:** proposta (vira aceita quando o Gustavo aprovar a publicação). Substitui os ADR 0006 e 0008 e, no visual da home, o ADR 0007.

## Contexto

O Gustavo pediu a versão 3.0 do zero, com a mesma paleta: "quero que seja uma experiência, tenha objetos 3D, leitura facilitada, que impressione o recrutador". Uma primeira versão com várias esculturas 3D foi recusada como genérica: "pode ter menos modelos 3D, faz um principal, com efeito de iluminação e shader, complexidade".

Não podiam piorar: LCP < 1,5 s, CLS < 0,05, Acessibilidade e SEO 100, CSP sem `'unsafe-inline'`, e a página legível sem JavaScript, sem placa de vídeo ou com movimento reduzido.

## Decisão

**Um objeto só, o rubi, atravessa o site inteiro.** Ele é desenhado por um motor próprio em WebGL2 (`src/scripts/gem/`), sem biblioteca de 3D, e a página é o cenário dele.

- **A pedra** é a interseção de 89 planos. O fragment shader segue cada raio por dentro dela (refração, reflexão total, absorção, dispersão). A luz principal é o ponteiro; arrastar gira a pedra e clicar acende.
- **A página dentro da pedra:** `page.ts` redesenha num canvas 2D os chãos e as letras gigantes que estão atrás dela, e o shader refrata essa imagem. As cáusticas são fótons lançados pela pedra e somados na página.
- **Percurso:** cada `Gem.astro` marca uma parada; `route.ts` leva a pedra de uma à outra com a rolagem. Entre paradas próximas ela atravessa a tela devagar e persegue a rolagem com um pequeno atraso, sem pular; entre as distantes, ou numa parada `apart`, some e aparece. No celular só voa entre vizinhas, como da abertura ao Sobre.
- **História do rubi** (`StoryChapter.astro`, `story.ts`, `src/lib/storyline.ts`): quatro quadros que andam para o lado enquanto a página desce. O boneco do Gustavo pega a caixa "sua ideia", põe no suporte, tira a pedra bruta, lapida a marteladas e ergue o rubi pronto. A lapidação é real: `cut.ts` tira um plano da casca de cada vez. Só o HTML, sem script, é uma lista de quatro passos com imagens.
- **O boneco** (`src/scripts/gem/figure/`): malha com esqueleto, desenhada no mesmo canvas do rubi, com a mão passando na frente da pedra. `scripts/figure/bake.mjs` converte o GLB (fora do Git) em três arquivos de `src/assets/figure/`, 510 KB no total. Caixa, suportes e martelo são geometria feita em `props.ts`; `actor.ts` junta os movimentos no tempo da rolagem. No fim da home ele volta, acenando (`greet`): o lugar é a caixa `[data-figure]` do contato. Só baixa quando um desses lugares está a até três telas. Se não baixar, a história segue com a caixa em CSS e a pedra sozinha, e o contato fica com a imagem parada.
- **Lapidação como forma do site:** topo dos capítulos, botões, capas e cabeçalho têm cantos cortados em ângulo (`faceted`, `.chapter-ground`).
- **Vidro nos botões e no cursor** (2026-12-24, no lugar das facetas em gradiente): refração adaptada de millkivey/liquid-glass (MIT, `THIRD_PARTY.md`). O pacote inteiro tem 200 KB; entrou só a conta da ótica, em cerca de 3 KB. A refração usa `backdrop-filter` com filtro SVG, que só o Chromium aceita; nos outros o vidro fica sem ela.
- **Rolagem:** só Lenis. GSAP e ScrollTrigger saíram; quem prende é `position: sticky`.

### O que segura o desempenho

- **Primeira pintura sem 3D.** O HTML traz a imagem parada do rubi (`GemStill.astro`), desenhada pelo mesmo motor (`npm run stills`), na mesma pose e luz do primeiro quadro. O motor baixa depois da primeira pintura.
- **Espera visível.** Enquanto os shaders compilam, a pedra acende de baixo para cima e uma plaquinha avisa "Lapidando o rubi…". A rolagem não espera.
- **Dois programas.** A casca da pedra bruta dobra o tempo de compilação, então vai num segundo programa, compilado depois do primeiro quadro. Medido em 2026-12-24 na máquina do Gustavo, sem cache: o rubi liga em 1,6 s (com tudo num programa só, 4 s) e a casca fica pronta uns 2 s depois.
- **Nitidez pela folga.** `pace.ts` baixa a resolução do canvas quando os quadros atrasam e sobe quando sobra tempo. Parada, a pedra soma amostras e depois para de desenhar.
- **Sem placa de vídeo**, com renderizador por software, sem WebGL2 ou com o contexto perdido: ficam as imagens paradas.
- **Movimento reduzido:** nada é baixado; sem Lenis, cursor nem 3D, e a história vira a lista.

## Alternativas consideradas

- **Three.js:** 150 KB ou mais para usar câmera e malha, que aqui não existem; o efeito inteiro está no shader. O motor próprio cabe em menos de 25 KB com a rolagem e o cursor.
- **Vídeo do rubi pré-renderizado:** não reage ao ponteiro nem refrata o texto da página.
- **Várias peças 3D, uma por seção:** feita e recusada.
- **Manter GSAP:** o que ele fazia (prender e interpolar) ficou em `sticky` e numa função pura e testável.

## Consequências

- JS da home: 103,5 KB gzip de 130; motor, rolagem, cursor e vidro somam 29,4 KB de 55 (`npm run budget`, 2026-12-24). O boneco fica fora dessa conta, porque só baixa perto da história: 13 KB de código e 510 KB de arquivos.
- Rolagem da história no computador do Gustavo: 59 quadros por segundo, 99% deles em até 17 ms, em 1440 × 900 e em 390 × 844. **Falta medir em celular de verdade e em placa integrada.**
- O rubi é a interseção de semiespaços: qualquer sólido convexo serve, formas côncavas não.
- O capítulo não pode criar contexto de empilhamento (`transform`, `opacity` ou `z-index` nele): o rubi passa entre o chão e o texto.
- Mudou a pedra, a pose ou a luz? Gerar as imagens de novo com `npm run stills`.
- O e2e roda sem placa de vídeo, então cobre a página, a história e as imagens paradas, não o desenho da pedra. O visual se confere à mão.
- Saíram da home: carrossel curvo, "Em números", "Como eu trabalho", as camadas do Lumina e a frase-manifesto. Os dados continuam em `src/content/`.
- Com o boneco, a rolagem da história continua a 60 quadros por segundo no mesmo computador (p99 de 16,8 ms, igual a sem ele; 2026-12-24).
- Mudou o GLB do boneco? Rodar `node scripts/figure/bake.mjs <arquivo.glb> 36000` e conferir `tests/unit/figure.test.ts`; a imagem do aceno se refaz com `node scripts/figure/still.mjs <endereço do site>`.

## Referências

- [WebGL best practices, MDN](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices) (compilar em paralelo, `KHR_parallel_shader_compile`)
- [Optimize LCP, web.dev](https://web.dev/articles/optimize-lcp)
- [WCAG 2.2, 2.3.3 Animation from Interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)
