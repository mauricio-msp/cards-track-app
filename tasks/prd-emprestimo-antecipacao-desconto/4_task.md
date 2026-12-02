# Task 4.0 — Web: empréstimo no formulário + badge

## Objetivo
O formulário "Adicionar despesa" permite marcar Empréstimo (valor da prestação, data da 1ª prestação, 1 membro), e a lista mostra o badge "Empréstimo".

## Contexto
- PRD: `RF-1`, `RF-2`, `RF-3`, `RF-6`; `§ Experiência do Usuário`
- Techspec: `§ Desenho dos Componentes › Web` (`loan-card.tsx`, `use-create-purchase-form.ts`, `lib/build-purchase-payload.ts`, `purchase-form-fields.tsx`, `purchase-summary.tsx`, `get-card-purchases.ts`, `purchases-item.tsx`), `§ Skills Aplicáveis`

## Dependências
1.0

## Subtarefas
- [x] **4.1** Ativar as skills `shadcn`, `vercel-react-best-practices`, `vercel-composition-patterns` e `ui-ux-pro-max`.
- [x] **4.2** `lib/build-purchase-payload.ts` (puro): empréstimo → `amount = prestação × N`, `kind: 'loan'`, sem recorrência; compra inalterada. Usar no submit de `use-create-purchase-form.ts` com o estado `isLoan`.
- [x] **4.3** `loan-card.tsx` (espelha `recurring-card.tsx`, exclusivo com recorrência); `purchase-form-fields.tsx` troca os labels e restringe a 1 membro; `purchase-summary.tsx` mostra `N × prestação = total`.
- [x] **4.4** `api/create-purchase.ts` aceita `kind`; `GetCardPurchasesItem` + `kind` (default `purchase`); badge "Empréstimo" (ícone `Landmark` + texto) em `purchases-item.tsx`.
- [x] **4.5** Testes — `lib/build-purchase-payload.spec.ts` (empréstimo e compra).

## Critério de conclusão
- Cadastrar um empréstimo pela UI gera as prestações, e o badge aparece na lista.
- `npx tsc -b`, `npx biome check src` e `npx vitest run` (web) verdes.
