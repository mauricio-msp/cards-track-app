# Task 1.0 — API: schema + empréstimo no cadastro

## Objetivo
Persistir o tipo do lançamento (`purchase` | `loan`) e a coluna `installments.original_amount`, e permitir criar empréstimo via `POST /api/purchases` sem validação de limite, com `kind` exposto na listagem do cartão.

## Contexto
- PRD: `RF-1`, `RF-2`, `RF-3`, `RF-4`, `RF-5`, `RF-8`
- Techspec: `§ Modelo de Dados`, `§ Desenho dos Componentes › API` (dto, create-purchase, purchases.repository `createPurchase`/`getTotalUnpaid`, cards.repository `findTotalAmountUsed`/`mapPurchaseRows`), `§ Interfaces e Contratos`

## Dependências
Nenhuma.

## Subtarefas
- [x] **1.1** Schema: `purchaseKind` pgEnum + `purchases.kind` (default `purchase`); `installments.originalAmount` nullable; exportar em `schema/index.ts`; `pnpm db:push`.
- [x] **1.2** DTO: `kind` em `createPurchaseDto` com `superRefine` para empréstimo (não recorrente, 1 membro, sem start/end, `amount` divisível por `installmentsCount`); `kind` em `purchaseCreateResultSchema`.
- [x] **1.3** `CreatePurchaseUseCase`: pular a checagem de limite quando `kind === 'loan'`.
- [x] **1.4** `PurchasesRepository.createPurchase` grava `kind`; `getTotalUnpaid` filtra `kind = 'purchase'` (adicionar joins).
- [x] **1.5** `CardsRepository.findTotalAmountUsed` filtra `kind = 'purchase'`; `mapPurchaseRows` expõe `kind`; atualizar `CardPurchase` e o response schema de `GET /api/cards/:cardId/purchases`.
- [x] **1.6** Testes (vitest) — `create-purchase.use-case.spec.ts` novo: empréstimo acima do limite é criado e não chama `getTotalUnpaid`; compra acima do limite continua bloqueada; competência da 1ª prestação em 21/12/2026 calculada corretamente. Spec do DTO: rejeita empréstimo recorrente, com 2 membros ou com `amount` não divisível; aceita payload sem `kind` (default `purchase`).

## Critério de conclusão
- `POST /api/purchases` com `kind: 'loan'` cria 10 parcelas de valor fixo em meses consecutivos, ignorando o limite.
- A listagem retorna `kind`; o limite usado não inclui empréstimos.
- `npx vitest run` (api) verde; typecheck da api sem erros.
