# Tarefas — Projeção de Saldo Mensal pelo Salário

> Base: `prd.md` + `techspec.md` desta pasta. Cada tarefa tem seu `[N]_task.md`.

## Ordem de execução

- [x] **1.0** Schema de renda + domínio da projeção — tabelas e `buildProjection` testado → `1_task.md`
- [x] **2.0** Módulo API `income` — CRUD de renda/extras e endpoint de projeção com testes → `2_task.md`
- [x] **3.0** Web: configuração de renda e rendas extras — dialogs, sugestões testadas → `3_task.md`
- [x] **4.0** Web: tela de projeção — resumo, cenário, gráfico, tabela, detalhe do mês, menu → `4_task.md`

## Notas de sequência

1.0 → 2.0 → (3.0, 4.0). 3.0 e 4.0 compartilham `features/projection/api` e `hooks` (criados na 3.0).
