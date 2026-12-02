# Tarefas — Despesa Fixa Fora de Cartão

> Base: `tasks/prd-despesa-fixa-fora-cartao/prd.md` + `tasks/prd-despesa-fixa-fora-cartao/techspec.md`.
> Cada tarefa tem seu arquivo `[N]_task.md` com detalhe e testes.

## Ordem de execução

- [x] **1.0** Schema e regras de domínio — tabelas + `buildSchedule`/`propagateEstimate`/`summarize` testadas → `1_task.md`
- [x] **2.0** Módulo API `fixed-expenses` — use cases, repositório, rotas e wiring com testes → `2_task.md`
- [x] **3.0** Web: lista e cadastro — feature, rota `/fixed-expenses`, dialog de cadastro, item no menu → `3_task.md`
- [x] **4.0** Web: cronograma da despesa — rota `/fixed-expenses/$id`, edição de valor, pago, lote, editar/excluir → `4_task.md`
- [x] **5.0** Web: card na aba do membro — parcela do mês ao lado dos cartões → `5_task.md`

## Notas de sequência

- 1.0 → 2.0 obrigatório (schema e domínio antes dos use cases).
- 3.0 depende de 2.0; 4.0 e 5.0 dependem de 3.0 (api/hooks da feature), mas são independentes entre si.
- `drizzle-kit push` roda ao fim da 1.0.
