# Tech Spec — Empréstimo no Cartão com Antecipação com Desconto

> PRD: `tasks/prd-emprestimo-antecipacao-desconto/prd.md`. Esta spec descreve COMO. Referencie os requisitos por `RF-N`, não os recopie.

## Visão Geral da Arquitetura

A feature reaproveita o modelo atual `purchases → purchase_members → installments → invoices`. Nenhuma entidade nova:

- **Empréstimo** = `purchases` com `kind = 'loan'` (RF-1..8). A geração das prestações usa o `createPurchase` existente: `purchaseDate` = data da 1ª prestação; a 1ª fatura do empréstimo é o **mês/ano da própria data** (`resolveFirstInvoice` em `create-purchase.use-case.ts`, sem `calculateInvoiceCompetence`), e o loop existente gera `1ª + (N−1)` meses (RF-4). *(Revisado em 2026-11-27: antes o empréstimo seguia a competência do cartão.)*
- **Desconto na antecipação** = `installments.amount` passa a valer o valor rateado do pago, e o valor cheio fica guardado em `installments.original_amount` (RF-12..15). Como todos os totais (faturas, membros, métricas) já somam `installments.amount`, o desconto propaga sem mexer em agregações (RF-5, RF-14).

Decisões fechadas com o usuário:
1. Empréstimo **não consome limite**: pula a validação e fica fora do "limite usado".
2. **Reconciliar antecipações ignora** cotas com desconto.
3. **Rateio**: `floor(pago / N)` por parcela, e o resto em centavos vai para a parcela de **maior `number`**.

Fluxo ponta a ponta:
- **Cadastro:** web `CreatePurchaseForm` (toggle Empréstimo) → `POST /api/purchases` (`kind: 'loan'`) → `CreatePurchaseUseCase` (sem limite) → `PurchasesRepository.createPurchase` (grava `kind`).
- **Antecipação:** `AnticipateDialog` (valor pago opcional) → `PATCH /api/purchases/:pmId/anticipate` (`paidAmount?`) → `AnticipatePurchaseUseCase` → `splitPaidAmount` → `relocateInstallmentsToCurrentInvoice` (grava `amount`/`original_amount`).
- **Desfazer:** `RevertAnticipationUseCase` / `revertPurchaseMemberAnticipations` restauram `amount = COALESCE(original_amount, amount)`.

## Desenho dos Componentes

### API (Fastify/Drizzle)

**Schema** (`api/src/db/schema/`) — ver Modelo de Dados.

**`modules/purchases`**
- `http/dto/purchases.dto.ts`
  - `createPurchaseDto`: + `kind: z.enum(['purchase','loan']).optional().default('purchase')`. `superRefine` quando `kind === 'loan'`: `isRecurring` deve ser falso, exatamente 1 membro, sem `startInstallment`/`endInstallment` e `amount` divisível por `installmentsCount` (garante prestação fixa, RF-3).
  - `anticipatePurchaseDto`: + `paidAmount: z.coerce.number().int().positive().optional()` (centavos).
  - `purchaseCreateResultSchema`: + `kind`.
- `application/use-cases/create-purchase`: se `data.kind === 'loan'`, pula `getTotalUnpaid` e a checagem de limite. Precisa de `findCardByOwner`, ownership e membros ativos (sem mudança).
- `infra/purchases.repository.ts`
  - `createPurchase`: grava `kind`.
  - `getTotalUnpaid`: filtra `purchases.kind = 'purchase'`. Hoje esta query não faz join com `purchases`: adicionar `innerJoin(purchaseMembers)` + `innerJoin(purchases)`.
  - `findUnpaidFutureInstallments`: retorna também `amount`.
  - `relocateInstallmentsToCurrentInvoice`: novo parâmetro opcional `paidAmounts?: Array<{ id: string; amount: number }>`. Quando presente, na mesma transação, atualiza cada linha com `original_amount = COALESCE(original_amount, amount)` e `amount = <rateado>`. Usar um único `UPDATE … SET amount = CASE id WHEN … END` via `sql` ou um loop no `tx`; N ≤ 10 parcelas, então o loop é aceitável. Também decrementa `purchase_members.amount` pelo desconto total, para que `totalOwed` reflita RF-14.
  - `revertPurchaseMemberAnticipations`: no `set`, `amount: sql\`COALESCE(${installments.originalAmount}, ${installments.amount})\``, `originalAmount: null`. Antes do update, soma `original_amount − amount` das linhas e incrementa `purchase_members.amount` por esse valor (RF-15). Retorna `{ count, restoredAmount }`.
  - `findAnticipatedInstallments`: retorna também `originalAmount` (para o `revertedAmount` usar o valor cheio).
- `application/use-cases/anticipate-purchase`: depois de selecionar as candidatas, calcula `fullAmount = Σ amount`. Se houver `paidAmount`:
  - `paidAmount > fullAmount` → `InvalidPaidAmountError` (400, mensagem `"Valor pago (R$ X) não pode ser maior que o total das parcelas (R$ Y)"`) (RF-11);
  - caso contrário, `splitPaidAmount(paidAmount, selected)` → passa `paidAmounts` ao repositório.
  - Retorno: `{ anticipatedAmount, installmentsAnticipated, fullAmount, discount }`. Sem `paidAmount`, o comportamento atual é idêntico (RF-10).
- `domain/errors/purchases.errors.ts`: + `InvalidPaidAmountError` (mesmo padrão das demais, mapeada para 400 no controller).

**`api/src/utils/split-paid-amount.ts`** (novo, puro):
```ts
splitPaidAmount(paid: number, rows: { id: string; number: number }[]): { id: string; amount: number }[]
```
`base = Math.floor(paid / n)`; a linha de maior `number` recebe `base + (paid − base·n)`. Pré-condição: `paid > 0`, `n ≥ 1`.

**`modules/cards`**
- `infra/cards.repository.ts`
  - `findPurchases` / `mapPurchaseRows`: selecionar `purchases.kind` e `installments.originalAmount`; expor `kind` no grupo e acumular `anticipationDiscount += originalAmount − amount` para linhas com `originalAmount != null`.
  - `findTotalAmountUsed`: + `eq(purchases.kind, 'purchase')` (empréstimo fora do limite usado).
  - `findMonthTotalAmount`: **sem filtro**, porque o empréstimo entra na fatura (RF-5).
  - `findAnticipatedPurchaseMembers`: retorna `{ id, hasDiscount }` (`GROUP BY` + `bool_or(original_amount IS NOT NULL)`); o `ReconcileAnticipationsUseCase` pula `hasDiscount` *(ajustado na Task 3.0: decisão no use case, testável)*.
  - `revertAnticipationInInvoice`: guard `original_amount IS NULL` no WHERE — linhas com desconto nunca são movidas pelo reconcile (só o revert da compra, que também devolve o desconto ao membro).
  - `revertPurchaseMemberAnticipations` (purchases): `SELECT … FOR UPDATE` das linhas a reverter, soma o desconto em JS e retorna `{ count, restoredAmount }` — idempotente sob reverts concorrentes.
- `domain/repositories/cards.repository.interface.ts` (`CardPurchase`) e `http/routes.ts` (response schema): + `kind: z.enum(['purchase','loan'])`, `anticipationDiscount: z.number()`.

### Web (React/Vite)

**API/hooks** (`web/src/features/credit-card/`)
- `api/get-card-purchases.ts`: `GetCardPurchasesItem` + `kind: z.enum(['purchase','loan']).default('purchase')`, `anticipationDiscount: z.coerce.number().default(0)`.
- `api/anticipate-purchase.ts`: body `{ anticipateCount, paidAmount? }`. `use-anticipate-purchase.ts` repassa e exibe toast com valor pago + desconto (RF-17) a partir do response.
- `api/create-purchase.ts`: payload aceita `kind`.
- `hooks/forms/use-create-purchase-form.ts`: estado `isLoan` (mesmo padrão de `isRecurring`). Com `isLoan`:
  - parcelamento obrigatório, recorrência desabilitada, apenas 1 membro;
  - o valor digitado no membro é **da prestação**: o submit envia `amount = prestação × installmentsCount` e `kind: 'loan'`;
  - `purchaseDate` = data da 1ª prestação.
  Extrair a montagem do payload para `lib/build-purchase-payload.ts` (puro, testável).

**Componentes**
- `components/forms/fields/loan-card.tsx` (novo): card com `Switch` "Empréstimo", espelhando `recurring-card.tsx`. É mutuamente exclusivo com recorrência.
- `purchase-form-fields.tsx`: renderiza `LoanCard`. Com `isLoan`, troca os labels ("Valor da prestação", "Data da 1ª prestação") e mostra o total `N × prestação` em `purchase-summary.tsx` (RF-3).
- `components/purchases/anticipate-dialog.tsx` (novo): substitui o `ActionAlertDialog` de antecipação em `purchases-item.tsx`. Usa `Dialog` do shadcn com:
  - resumo (parcelas, soma cheia = `perInstallmentAmount × count`);
  - campo opcional "Valor pago" com a mesma máscara BRL de `member-amounts-field.tsx`;
  - desconto em tempo real.
  Validação client (≤ soma, > 0) via `lib/anticipation-discount.ts` (`computeAnticipationDiscount(full, paid?)` → `{ discount, error? }`). O erro fica em `FieldError` + `aria-describedby`.
- `purchases-item.tsx`: `Badge` "Empréstimo" (ícone `Landmark` + texto) quando `kind === 'loan'` (RF-6). Com `anticipationDiscount > 0`, exibe "Antecipado com desconto de R$ X" junto ao status de antecipação (RF-13).
- Filtro/busca (`lib/filter-purchases.ts`): sem mudança obrigatória. A busca textual já cobre a descrição. Filtro por tipo fica fora (o PRD fala em "filtrados ou buscados").

## Skills Aplicáveis

- `shadcn` — `Dialog`, `Badge`, `Switch`, `Field`/`FieldError`, `InputGroup` já instalados. API Base UI (`render`, não `asChild`, em código novo). Não recriar componentes.
- `vercel-react-best-practices` / `vercel-composition-patterns` — `AnticipateDialog` como componente próprio, sem novas props booleanas em `PurchasesItem` além do necessário. `LoanCard` segue a composição do `RecurringCard`.
- `ui-ux-pro-max` / `web-design-guidelines` — labels visíveis, erro anunciado, badge com texto (não só cor), foco no campo ao abrir o diálogo.
- `superpowers:test-driven-development` (api/CLAUDE.md) — utils puros e use cases primeiro com spec.
- `security-review` — DTO Zod na fronteira (`paidAmount` inteiro positivo, `kind` enum) e ownership mantido via `findPurchaseMemberWithCard`/`findCardByOwner`.

## Interfaces e Contratos

| Endpoint | Mudança | RF |
| --- | --- | --- |
| `POST /api/purchases` | body + `kind?: 'purchase' \| 'loan'` (default `purchase`); response `purchase.kind`. Loan inválido → 400 | RF-1..4 |
| `PATCH /api/purchases/:pmId/anticipate` | body + `paidAmount?: number` (centavos); response 200 `{ message, anticipatedAmount, installmentsAnticipated, fullAmount, discount }`; 400 `InvalidPaidAmountError` | RF-9..12, 16, 17 |
| `DELETE /api/purchases/:pmId/anticipate` (desfazer) | sem mudança de contrato; `revertedAmount` passa a refletir o valor original restaurado | RF-15 |
| `GET /api/cards/:cardId/purchases` | item + `kind`, `anticipationDiscount` | RF-6, RF-13 |
| `/api/cards/:cardId/reconcile-anticipations` | sem mudança de contrato; pula cotas com desconto | — |

Valores monetários sempre em **centavos inteiros**.

## Modelo de Dados

```ts
// schema/purchases.ts
export const purchaseKind = pgEnum('purchase_kind', ['purchase', 'loan'])
kind: purchaseKind('kind').notNull().default('purchase'),

// schema/installments.ts
// Full value before a discounted anticipation; null when amount was never discounted.
originalAmount: integer('original_amount'),
```

O banco tem dados, então aplicar com `pnpm db:push` (`drizzle-kit push`), não migrate. O default `'purchase'` preenche as linhas existentes. `original_amount` é nullable e não exige backfill. Exportar `purchaseKind` em `schema/index.ts`.

## Pontos de Integração

- **members / metrics**: somam `installments.amount`, então refletem o empréstimo e o desconto automaticamente. Sem mudança.
- **subscriptions job** (`ensure-subscription-purchases.job.ts`): cria compras com `kind` default. O DTO proíbe empréstimo recorrente. Sem mudança.
- **AI parse** (`ai/parse-purchase`): não infere empréstimo. Sem mudança.
- **Edição (RF-7)**: o endpoint `PATCH /api/purchases/:pmId` ainda não existe (o web está com stub em `update-purchase.ts`). Editar empréstimo herda essa limitação. Excluir/antecipar/desfazer funcionam pelo mesmo `pmId`.

## Análise de Impacto

- `getTotalUnpaid` e `findTotalAmountUsed` passam a excluir empréstimos. Isso muda o "limite usado" exibido apenas quando houver empréstimo. Sem regressão para compras.
- `relocateInstallmentsToCurrentInvoice` e `revert*` ganham escrita de `amount`/`original_amount`. Risco: perder o valor cheio em uma antecipação dupla da mesma parcela. Mitigado por `COALESCE(original_amount, amount)`: a primeira gravação vence, e parcelas já antecipadas não são candidatas (`findUnpaidFutureInstallments` só pega faturas futuras).
- Reconcile passa a pular cotas com desconto. Isso é comportamento novo e precisa estar documentado no teste.
- Antecipar com `paidAmount` ajusta `purchase_members.amount`, e o revert devolve o mesmo valor. Os dois na mesma transação que move as parcelas, para evitar estado parcial.
- Web: `purchases-item.tsx` troca o diálogo de confirmação de antecipação pelo novo `AnticipateDialog`. O fluxo sem valor pago fica idêntico ao atual.
- **RF-18** (cadastro do empréstimo Nubank) é operação de dados pela UI depois do deploy, não código: 10 × R$ 572,43, 1ª prestação 21/12/2026, membro dono.

## Estratégia de Testes

**API (vitest, fakes de repositório como nos specs existentes):**
- `utils/split-paid-amount.spec.ts`:
  - soma exata;
  - resto na maior `number` (inclusive com entrada em ordem reversa do modo `tail`);
  - `n = 1`;
  - `paid` divisível.
- `create-purchase.use-case.spec.ts` (novo):
  - empréstimo não chama `getTotalUnpaid` e cria mesmo acima do limite;
  - compra continua bloqueando acima do limite;
  - DTO rejeita empréstimo recorrente, com 2 membros ou com `amount` não divisível.
- `anticipate-purchase.use-case.spec.ts` (estender):
  - sem `paidAmount` mantém o comportamento atual (sem `paidAmounts`);
  - `paidAmount > fullAmount` → `InvalidPaidAmountError`;
  - `paidAmount` válido → `paidAmounts` rateados e `discount` correto;
  - modos `gap`/`tail`.
- `revert-anticipation.use-case.spec.ts` (estender): `revertedAmount` usa o `originalAmount` quando presente.
- `reconcile-anticipations.use-case.spec.ts` (estender): cota com desconto não é revertida nem reaplicada.
- Caso da 1ª fatura (RF-4): empréstimo com 1ª prestação em 21/12/2026 → `invoiceMonth/Year` = Dez/2026 mesmo com fechamento anterior; compra na mesma data continua na competência do cartão. Coberto em `create-purchase.use-case.spec.ts`.

**Web (vitest):**
- `lib/anticipation-discount.spec.ts`: vazio → desconto 0; maior que a soma → erro; ≤ 0 → erro; válido → desconto.
- `lib/build-purchase-payload.spec.ts`: empréstimo envia `amount = prestação × N`, `kind: 'loan'`, sem recorrência; compra mantém o payload atual.

## Observabilidade

- Controllers já usam `req.log`. Logar `info` na antecipação com `{ pmId, count, fullAmount, paidAmount, discount }` e na criação de empréstimo com `{ purchaseId, kind, installmentsCount }`. Sem dados pessoais além de IDs.
- Erros de domínio (`InvalidPaidAmountError`) retornam 400 com mensagem PT-BR, exibida no toast do web (RF-17).

## Comandos de Verificação

```bash
# api/
pnpm db:push           # aplica purchase_kind + installments.original_amount
npx vitest run         # testes da api

# web/
npx tsc -b             # typecheck
npx biome check src    # lint/format (Biome — web/biome.json; ignorar script `lint`)
npx vitest run         # specs de lib/
```
