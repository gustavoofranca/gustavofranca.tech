# Aprendizados

Registro da regra dos 3 (ver `.claude/rules/erros-recorrentes.md`). Uma linha por ocorrência, sem dados pessoais nem segredos.

## Em observação

| Padrão | Contagem | Ocorrências (data, contexto) |
|---|---|---|
| Confiar em saída filtrada ou cortada (`grep ... \| head`) para afirmar resultado | 2 | 2026-11-10: disse ao Gustavo que eram 9 `TODO(gustavo)`; o `scripts/content-todos.mjs` mostrou mais 22 nos estudos de caso. Contar pelo script oficial, nunca por lista truncada. 2026-12-21: `npm run check \| grep error\|Result` não mostrou a falha de YAML (aspas no coverAlt do Conexão); o hook de Stop pegou. Ler o código de saída e o fim da saída sem filtro |
| Enviar mudança no CI sem conferir antes que ela passa | 2 | 2026-12-16: a troca do navegador do Lighthouse passou no Windows e quebrou no Ubuntu (nenhum relatório gerado; causa provável: sandbox do Chrome). 2026-12-21: teto de fonte do lhci valendo para todas as URLs reprovou o estudo de caso (mono). Rodar `lhci assert` sobre `.lighthouseci` local antes de enviar |
| Aumentar alvo/tamanho de elemento posicionado (`bottom`/`absolute`) sem compensar a posição | 1 | 2026-12-21: `.work-all` foi de 2rem a 2,5rem na tela baixa e passou a cobrir os links do projeto (CI do 2221f20, teste 800 × 540). Ao crescer um elemento ancorado embaixo, conferir o que fica acima dele. Na 1ª correção (`bottom: 0`) a regra perdia a cascata para a regra base que vinha depois no mesmo bloco; a revisão final pegou. Conferir o valor computado, não só o fonte |
| Encerrar a vez com pergunta e parar, quando o Gustavo já autorizou decidir pela recomendada | 1 | 2026-12-21: terminei com "Começo a proposta?" e o trabalho ficou parado ~5 h. Com autonomia dada, seguir pela recomendada e só registrar a decisão |
| Commit de `.astro` sem rodar `npm run check` (lint e testes não pegam tipo) | 1 | 2026-12-24: `class:list` recebendo `false` em `ProjectsIndex.astro` entrou no c4d49b5; só apareceu no `check` seguinte. Rodar `npm run check` antes de cada commit que mexe em componente |
| Comportamento que depende do nome que o navegador devolve, dado como pronto sem teste no navegador | 1 | 2026-12-24: o contorno do cursor nos cantos cortados procurava `bevel`, mas o Chrome atual responde `superellipse(0)`; saía redondo no link do Gustavo. Agora há `isBevel` e um teste que compara a lente com o botão. Valor lido de `getComputedStyle` pede teste e2e |
| Trocar algo do sistema (a seta do mouse) e dar como pronto sem testar onde o substituto falha | 1 | 2026-12-24: o cursor próprio sumia no alto contraste do Windows (branco no branco, com a seta escondida) e travava na beirada do quadro do Turnstile. A revisão com as skills pegou depois do link enviado. Testar `forced-colors`, movimento reduzido e quadro de outro site, e rodar as revisões de interface antes de mostrar |

## Promovidas

| Padrão | Virou | Onde |
|---|---|---|
| Hook guarda-git com falso positivo na regra do `git add` (3 ocorrências em 2026-10-30: T1, T13 e nota do controller) | Correção do hook, autorizada pelo Gustavo: só os argumentos do próprio `git add`, fora de aspas, com `-f` sensível a maiúscula; teste | `.claude/hooks/guarda-git.mjs`, `tests/unit/guardaGit.test.ts` |
| Atribuição ao Claude em commit (regra global, sem exceção) | Hook | `.claude/hooks/guarda-git.mjs` |
| Entregar pedido amplo sem cobrir todos os itens (3 ocorrências: duas em 2026-10-30, busca de skills e fila de tarefas; 2026-12-13, auditoria do Claude Code só com uma sessão e sem avaliar os prompts) | Regra de texto: conferir item por item e dizer o que faltou | `CLAUDE.md` › Como o Gustavo gosta de trabalhar |
