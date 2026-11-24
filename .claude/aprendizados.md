# Aprendizados

Registro da regra dos 3 (ver `.claude/rules/erros-recorrentes.md`). Uma linha por ocorrência, sem dados pessoais nem segredos.

## Em observação

| Padrão | Contagem | Ocorrências (data, contexto) |
|---|---|---|
| Entregar pedido amplo sem cobrir todos os itens | 2 | 2026-10-30: busca de skills ficou só no TCC (sem varrer o PC e sem pesquisa na web) e as regras de desenvolvimento não foram criadas; 2026-10-30: fila de 4 tarefas (texto, ícones, níveis, deploy) parada esperando resposta sobre um item só, sem avançar nos que estavam claros |
| Contar pendências com saída cortada (`grep ... \| head`) e afirmar o total | 1 | 2026-11-10: disse ao Gustavo que eram 9 `TODO(gustavo)`; o `scripts/content-todos.mjs` mostrou mais 22 nos estudos de caso. Contar pelo script oficial, nunca por lista truncada |

## Promovidas

| Padrão | Virou | Onde |
|---|---|---|
| Hook guarda-git com falso positivo na regra do `git add` (3 ocorrências em 2026-10-30: T1, T13 e nota do controller) | Correção do hook, autorizada pelo Gustavo: só os argumentos do próprio `git add`, fora de aspas, com `-f` sensível a maiúscula; teste | `.claude/hooks/guarda-git.mjs`, `tests/unit/guardaGit.test.ts` |
| Atribuição ao Claude em commit (regra global, sem exceção) | Hook | `.claude/hooks/guarda-git.mjs` |
