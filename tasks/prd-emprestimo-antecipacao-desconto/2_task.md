# Task 2.0 — API: antecipação com valor pago

## Objetivo
`PATCH /api/purchases/:pmId/anticipate` aceita `paidAmount` opcional. Com ele, as parcelas antecipadas passam a somar exatamente o valor pago, o valor cheio fica guardado em `original_amount`, e o response traz `fullAmount` e `discount`.

## Contexto
- PRD: `RF-9`, `RF-10`, `RF-11`, `RF-12`, `RF-14`, `RF-16`, `RF-17`
- Techspec: `§ Desenho dos Componentes › API` (`split-paid-amount`, anticipate-purchase, `relocateInstallmentsToCurrentInvoice`, `findUnpaidFutureInstallments`, `InvalidPaidAmountError`), `§ Interfaces e Contratos`, `§ Observabilidade`

## Dependências
1.0

## Subtarefas
- [x] **2.1** `api/src/utils/split-paid-amount.ts` (puro): `floor(paid/n)` por parcela, resto na maior `number`.
- [x] **2.2** `anticipatePurchaseDto` + `paidAmount`; `InvalidPaidAmountError` (400) e mapeamento no controller; response schema da rota com `fullAmount` e `discount`.
- [x] **2.3** Repo: `findUnpaidFutureInstallments` retorna `amount`; `relocateInstallmentsToCurrentInvoice` aceita `paidAmounts`, grava `amount` + `original_amount = COALESCE(original_amount, amount)` e decrementa `purchase_members.amount` pelo desconto, tudo na mesma transação.
- [x] **2.4** `AnticipatePurchaseUseCase`: calcula `fullAmount`, valida `paidAmount ≤ fullAmount`, rateia e retorna `{ anticipatedAmount, installmentsAnticipated, fullAmount, discount }`; log `info` no controller.
- [x] **2.5** Testes — `split-paid-amount.spec.ts` (soma exata, resto na maior `number` com entrada reversa, `n=1`, valor divisível). Estender `anticipate-purchase.use-case.spec.ts`: sem `paidAmount` mantém o comportamento atual (sem `paidAmounts`); `paidAmount > full` → erro; valor válido → rateio e `discount`; modos `gap`/`tail`.

## Critério de conclusão
- Antecipar 3 parcelas de R$ 572,43 informando R$ 1.600,00 deixa a fatura atual com exatamente +R$ 1.600,00 e `discount` = R$ 117,29.
- Antecipar sem `paidAmount` mantém o comportamento anterior.
- `npx vitest run` (api) verde.
