# Task 4.0 — Web: cronograma da despesa

## Objetivo
Rota `/fixed-expenses/$id` com tabela de parcelas, edição inline de valor, pago/pendente, marcar vencidas em lote, editar nome/membro e excluir.

## Contexto
- PRD: RF-7..RF-11, RF-14, RF-15.
- Techspec: § Desenho dos Componentes › Web, § Interfaces e Contratos.

## Dependências
3.0

## Subtarefas
- [x] **4.1** `fixed-expense-schedule` + `installment-amount-cell` (badge Estimado com texto, foco/teclado).
- [x] **4.2** Ações: alternar pago, "Marcar vencidas como pagas", editar, excluir (AlertDialog).
- [x] **4.3** Rota `_app/fixed-expenses/$id.tsx` com Suspense/ErrorBoundary.
- [x] **4.4** Verificação manual do caso real (critério de aceite do PRD).

## Critério de conclusão
- Editar valor propaga estimativa nas posteriores; `npx tsc -b` e `npx biome check src` OK.
