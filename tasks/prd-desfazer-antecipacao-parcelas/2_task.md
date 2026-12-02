# Task 2.0 — Web: ação "Desfazer antecipação"

## Objetivo
Usuário desfaz antecipação pelo menu de ações da compra, com confirmação (nº de parcelas e valor) e toast de sucesso/motivo de bloqueio.

## Contexto
- Requisitos do PRD: `RF-1`, `RF-4`, `RF-7`, `RF-11`, `RF-12`
- Techspec: `§ Desenho dos Componentes > Web`, `§ Skills Aplicáveis`

## Dependências
1.0

## Subtarefas
- [x] **2.1** `api/revert-anticipation.ts` + export.
- [x] **2.2** Hook `useRevertAnticipation(cardId)` (invalidação de queries + toasts) + export.
- [x] **2.3** `lib/anticipation-revert.ts` (`getRevertSummary`).
- [x] **2.4** Item "Desfazer antecipação" em `PurchaseActionsItems` (visível só se antecipada).
- [x] **2.5** Diálogo de confirmação em `PurchasesItem`; wiring em `PurchasesList`; ajustar texto do diálogo de antecipar.
- [x] **2.6** Testes `lib/anticipation-revert.spec.ts` (1 e 2 membros, count nulo).

## Critério de conclusão
- Ação visível apenas em compras antecipadas; desfazer atualiza lista e totais.
- `npx tsc -b`, `npx biome check src`, `npx vitest run` (web) verdes.
