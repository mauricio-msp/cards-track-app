# Tarefas — Desfazer Antecipação de Parcelas

> Base: `tasks/prd-desfazer-antecipacao-parcelas/prd.md` + `tasks/prd-desfazer-antecipacao-parcelas/techspec.md`.
> Cada tarefa tem seu arquivo `[N]_task.md` com detalhe e testes.

## Ordem de execução

- [x] **1.0** API: endpoint de desfazer antecipação — `DELETE /api/purchases/:pmId/anticipate` com validações e reversão transacional → `1_task.md`
- [x] **2.0** Web: ação "Desfazer antecipação" — menu + diálogo de confirmação + mutation com toasts → `2_task.md`

## Notas de sequência

- 2.0 depende do contrato do endpoint da 1.0 (`techspec.md § Interfaces e Contratos`).
- Sem mudança de schema; nenhum `drizzle-kit push` necessário.
