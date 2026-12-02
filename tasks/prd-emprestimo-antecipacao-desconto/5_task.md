# Task 5.0 — Web: diálogo de antecipação com valor pago

## Objetivo
Antecipar abre um diálogo com a soma cheia e um campo opcional "Valor pago", com desconto em tempo real e validação. Depois de antecipar, o lançamento exibe o desconto obtido.

## Contexto
- PRD: `RF-9`, `RF-10`, `RF-11`, `RF-13`, `RF-17`; `§ Experiência do Usuário` (acessibilidade)
- Techspec: `§ Desenho dos Componentes › Web` (`anticipate-dialog.tsx`, `lib/anticipation-discount.ts`, `api/anticipate-purchase.ts`, `use-anticipate-purchase.ts`, `purchases-item.tsx`)

## Dependências
2.0, 3.0

## Subtarefas
- [x] **5.1** Ativar as skills `shadcn`, `vercel-react-best-practices`, `ui-ux-pro-max` e `web-design-guidelines`.
- [x] **5.2** `lib/anticipation-discount.ts` (puro): `computeAnticipationDiscount(full, paid?)` → `{ discount, error? }`.
- [x] **5.3** `api/anticipate-purchase.ts` + `paidAmount`; `use-anticipate-purchase.ts` mostra toast com valor pago e desconto, e o erro do servidor em toast.
- [x] **5.4** `anticipate-dialog.tsx` (shadcn `Dialog`, máscara BRL igual à de `member-amounts-field.tsx`, `FieldError` + `aria-describedby`, foco inicial no campo), substituindo o `ActionAlertDialog` de antecipação em `purchases-item.tsx`.
- [x] **5.5** `GetCardPurchasesItem` + `anticipationDiscount`; texto "Antecipado com desconto de R$ X" em `purchases-item.tsx`.
- [x] **5.6** Testes — `lib/anticipation-discount.spec.ts` (vazio → 0; maior que a soma → erro; ≤ 0 → erro; válido → desconto).

## Critério de conclusão
- Antecipar sem valor pago se comporta como antes; com valor pago, a fatura e o lançamento refletem o desconto.
- `npx tsc -b`, `npx biome check src` e `npx vitest run` (web) verdes.
