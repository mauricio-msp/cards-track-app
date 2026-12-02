# Task 5.0 — Web: card na aba do membro

## Objetivo
Exibir, na aba do membro (autenticada), um card por despesa fixa com a parcela do mês do filtro, ao lado dos cartões, com ação de marcar paga.

## Contexto
- PRD: RF-16..RF-19.
- Techspec: § Desenho dos Componentes › Web (composição `extraCards`), § Análise de Impacto.

## Dependências
3.0

## Subtarefas
- [x] **5.1** `member-fixed-expense-card` (visual consistente com cards de cartão, rótulo "Despesa fixa").
- [x] **5.2** `PurchasesByCardView` com `extraCards`; empty state só sem cartões e sem extras; página pública inalterada.
- [x] **5.3** Hook `useMemberFixedExpenses` ligado ao `usePurchasesFilter`.

## Critério de conclusão
- Card aparece no mês com parcela e some fora do intervalo; `npx tsc -b` e `npx biome check src` OK.
