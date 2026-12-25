---
paths:
  - "src/**/*"
  - "tests/**/*"
  - "lighthouserc.*"
  - "playwright.config.*"
  - "vitest.config.*"
---

# Regras de qualidade

Nenhuma tarefa está pronta sem rodar e ver passar: `npm run check`, `npm run lint`, `npm run test`, `npm run build`. Mudança visível ao usuário também roda `npm run test:e2e`. "Deve funcionar" não conta; mostre a saída.

## Testes
- **Unit (Vitest):** toda função de `src/lib/` com TDD: teste falhando primeiro, depois o código.
- **E2E (Playwright):** fluxos principais nos dois idiomas: home, história do rubi, lista e estudo de caso, ⌘K, troca de idioma, formulário (SMTP falso), 404.
- **Acessibilidade:** `@axe-core/playwright` em todas as páginas; zero violações `serious`/`critical`.
- Teste novo para todo bug corrigido (reproduz primeiro, depois corrige).
- Sem `test.skip`/`only` incondicional no commit; skip condicionado ao ambiente (ex.: GPU real) só com o motivo no texto.

## Orçamento de performance (falha o CI se estourar)
| Métrica | Limite |
|---|---|
| Lighthouse mobile: Performance | ≥ 95 |
| Lighthouse: Acessibilidade / SEO | 100 |
| Lighthouse: Boas práticas | ≥ 95 |
| JS total na home (gzip) | ≤ 130 KB |
| Chunk de movimento (gzip) | ≤ 55 KB |
| LCP (4G simulado) | < 1,5 s |
| CLS | < 0,05 |

- Lenis, cursor e rubi só no pacote de movimento, baixado depois da primeira pintura (`src/scripts/afterPaint.ts`); `npm run budget` o soma no total da home e falha se ele não existir. O LCP não espera por ele.
- Imagem acima da dobra com `loading="eager"` e `fetchpriority="high"`; o resto lazy.
- WebGL só no rubi (`src/scripts/gem/`), escrito à mão; sem placa de vídeo valem as imagens paradas, e é assim que o e2e e o Lighthouse medem (ADR 0009). O desenho da pedra se confere à mão, numa placa de verdade. Fontes da home ≤ 52 KB; sem fonte de CDN externa.

## Acessibilidade (WCAG 2.2 AA)
- HTML semântico (landmarks, um `h1` por página, hierarquia de títulos sem pular nível).
- Tudo operável por teclado, na ordem visual; "Pular para o conteúdo" no topo.
- Contraste AA (texto 4.5:1, componentes 3:1); o site tem um tema só. Rubi sobre preto só em forma ou texto grande.
- Rubi, letras da história e caixa com `aria-hidden="true"`; o conteúdo real (`h1`, passos da história, projetos) está no HTML. Nível da stack nunca só por cor.
- Alvo de toque ≥ 24×24 px; `lang` correto por página; formulário com `label` e erro ligado ao campo (`aria-describedby`).

## SEO e compartilhamento
- `<title>` e `description` próprios por página e idioma; URL canônica; `hreflang` PT/EN/x-default.
- `sitemap.xml` (`@astrojs/sitemap`) e `robots.txt`.
- JSON-LD `Person` na home, `ProfilePage` no Sobre e `CreativeWork` nos estudos de caso.
- Busca local: a cidade fica no título da home, nas descrições (uma vez em cada), na abertura e no rodapé. Sem lista de cidades nem página por cidade: o Google trata como [spam](https://developers.google.com/search/docs/essentials/spam-policies).
- Imagem Open Graph gerada por página; conferir a prévia do link antes de publicar.

## Revisão
- Antes de abrir PR: `code-review` e `simplify`. Formulário, cabeçalhos e deploy também passam por `security-review`.
- Feedback de revisão se verifica antes de aplicar (`superpowers:receiving-code-review`).
