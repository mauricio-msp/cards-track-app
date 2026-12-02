# Task 3.0 — API: desfazer e reconcile com desconto

## Objetivo
Desfazer a antecipação restaura o valor original das parcelas com desconto (e o `purchase_members.amount`), a reconciliação de antecipações ignora cotas com desconto, e a listagem expõe `anticipationDiscount`.

## Contexto
- PRD: `RF-13`, `RF-15`
- Techspec: `§ Desenho dos Componentes › API` (purchases.repository `revertPurchaseMemberAnticipations`/`findAnticipatedInstallments`, cards.repository `findAnticipatedPurchaseMembers`/`revertAnticipationInInvoice`/`mapPurchaseRows`), `§ Análise de Impacto`

## Dependências
2.0

## Subtarefas
- [x] **3.1** `revertPurchaseMemberAnticipations`: `amount = COALESCE(original_amount, amount)`, `original_amount = null` e incremento de `purchase_members.amount` pelo desconto, tudo em transação.
- [x] **3.2** `findAnticipatedInstallments` retorna `originalAmount`; `RevertAnticipationUseCase.revertedAmount` usa o valor original quando presente.
- [x] **3.3** Cards: `findAnticipatedPurchaseMembers` retorna `{ id, hasDiscount }` (`bool_or(original_amount IS NOT NULL)`) e o use case de reconcile pula `hasDiscount` *(desvio do `NOT EXISTS` original, para a regra ficar testável no use case)*; `revertAnticipationInInvoice` ignora linhas com `original_amount` (guard no WHERE).
- [x] **3.4** Listagem: `mapPurchaseRows` acumula `anticipationDiscount`; atualizar `CardPurchase` e o response schema.
- [x] **3.5** Testes — estender `revert-anticipation.use-case.spec.ts` (`revertedAmount` com `originalAmount`); estender `reconcile-anticipations.use-case.spec.ts` (cota com desconto não é revertida nem reaplicada); testar o cálculo de `anticipationDiscount` se for extraído para helper puro.

## Critério de conclusão
- Antecipar com desconto e depois desfazer devolve cada parcela à fatura original com o valor cheio, e os totais do membro voltam ao valor anterior.
- Reconciliar não altera cotas com desconto.
- `npx vitest run` (api) verde.
