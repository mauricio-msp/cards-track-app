# Tech Spec — Despesa Fixa Fora de Cartão

> PRD: `tasks/prd-despesa-fixa-fora-cartao/prd.md`. Esta spec descreve COMO. Requisitos referenciados por `RF-N`.

## Visão Geral da Arquitetura

Novo módulo vertical `api/src/modules/fixed-expenses/`, independente de `cards`/`purchases`/`invoices` (RF-4). Duas tabelas novas: `fixed_expenses` (cabeçalho) e `fixed_expense_installments` (cronograma materializado). As regras de negócio puras (gerar cronograma, propagar estimativa, resumir) ficam em `domain/` como funções sem I/O, testáveis com vitest.

No web, nova feature `web/src/features/fixed-expenses/` com rota `/_app/fixed-expenses` (lista + cadastro) e `/_app/fixed-expenses/$id` (cronograma). A aba do membro (`features/member/components/purchases-by-card.tsx`) recebe os cards de despesa fixa por composição, no mesmo carrossel horizontal dos cartões.

Fluxo: web (TanStack Query) → `apiRequest` → rotas Fastify (`authMiddleware`, DTO zod) → controller → use case → repository (Drizzle) → Postgres.

## Desenho dos Componentes

### API (Fastify/Drizzle)

Estrutura espelha `modules/subscriptions`:

```
modules/fixed-expenses/
  domain/
    schedule.ts                     # funções puras + spec
    errors/fixed-expenses.errors.ts
    repositories/fixed-expenses.repository.interface.ts
  application/use-cases/
    create-fixed-expense/           # valida membro do usuário, gera cronograma (RF-1..3, RF-6)
    get-fixed-expenses/             # lista + resumo (RF-12, RF-13)
    get-fixed-expense/              # detalhe + parcelas (RF-14)
    update-fixed-expense/           # nome, membro (RF-9)
    delete-fixed-expense/           # RF-15
    update-fixed-expense-installment/ # valor (RF-7, RF-8) e/ou pago (RF-10)
    pay-overdue-installments/       # RF-11
    get-member-fixed-expenses/      # parcela do mês por membro (RF-16, RF-18)
  http/{routes.ts, dto/fixed-expenses.dto.ts, controllers/*.controller.ts}
  infra/fixed-expenses.repository.ts
  index.ts                          # wiring, exporta fixedExpensesModule
```

**Funções de domínio (`domain/schedule.ts`)**
- `buildSchedule({ firstDueDate, dueDay, installmentsCount, amount })` → `{ number, dueDate, amount, isEstimated }[]`. Mês i = mês da primeira + i; dia = `min(dueDay, últimoDiaDoMês)` (RF-3). Parcela 1 `isEstimated=false`, demais `true` (RF-6). Datas como string `YYYY-MM-DD`, aritmética em UTC.
- `propagateEstimate(installments, confirmedNumber, amount)` → lista de `{ number, amount }` a atualizar: estimadas com `number > confirmedNumber` **até a próxima confirmada** (exclusiva) — depois dela, o "último valor conhecido" é o dela (RF-8, confirmação fora de ordem). Parcelas já pagas nunca são reestimadas (histórico). Retorno: `{ numbers, amount } | null`; o repositório reaplica os guardas (`is_estimated`, `paid_at is null`) no UPDATE.
- `summarize(installments)` → `{ paidCount, totalCount, paidAmount, remainingAmount, hasEstimatedRemaining, nextInstallment }` (RF-12). `nextInstallment` = primeira não paga por `number`.

**Use cases** recebem `userId` e verificam posse via `fixed_expenses.user_id` (404 se não pertencer). `update-fixed-expense-installment` roda em transação: atualiza a parcela (`amount`, `isEstimated=false` quando `amount` vier; `paidAt = now|null` quando `paid` vier) e aplica `propagateEstimate`. `pay-overdue-installments` seta `paidAt=now` onde `dueDate <= hoje` e `paidAt is null`. `get-member-fixed-expenses` usa `month` (0-based, padrão do repo) e `year`; sem parâmetros usa o mês calendário corrente; retorna a parcela cujo `dueDate` cai no mês (RF-18 → despesas sem parcela no mês ficam de fora).

Membro: valida com `members.userId = userId and deletedAt is null` (mais estrito que `subscriptions`, que não checa dono).

### Web (React/Vite)

```
features/fixed-expenses/
  api/      create-, get-fixed-expenses, get-fixed-expense, update-, delete-,
            update-installment, pay-overdue, get-member-fixed-expenses (+ index.ts)
  hooks/    use-* correspondentes (useSuspenseQuery / useMutation + toast sonner)
  lib/      schedule-preview.ts  # calcula data da última parcela para prévia no form
  components/
    fixed-expenses-page.tsx          # lista de cards-resumo + botão "Nova despesa"
    fixed-expense-summary-card.tsx   # RF-12
    create-fixed-expense-dialog.tsx  # form RHF+zod, CurrencyInput, DatePicker, Select de membro
    fixed-expense-schedule.tsx       # tabela de parcelas (Table shadcn) — RF-14
    installment-amount-cell.tsx      # edição inline de valor (RF-7)
    member-fixed-expense-card.tsx    # card na aba do membro (RF-16, RF-17)
routes/_app/fixed-expenses/index.tsx, routes/_app/fixed-expenses/$id.tsx
```

- Query keys: `['fixed-expenses']`, `['fixed-expenses', id]`, `['fixed-expenses', 'member', memberId, month, year]`. Mutações invalidam `['fixed-expenses']` (prefixo cobre todas).
- Aba do membro: `PurchasesByCardView` ganha prop `extraCards?: ReactNode[]` renderizada dentro do mesmo flex do carrossel; o empty state só aparece quando não há cartões **nem** extras. `PurchasesByCard` (autenticado) usa `useMemberFixedExpenses(memberId)` — **`useQuery` sem suspense**, declarado antes da query dos cartões: roda em paralelo e, se falhar, degrada para `[]` sem derrubar os cartões; `PublicPurchasesByCard` não passa nada (RF-19).
- Menu lateral: item "Despesas fixas" (`ReceiptText`) em `app-sidebar.tsx`.
- Valores sensíveis envolvidos em `HiddenValue` (modo ocultar valores).
- Loading via `Suspense` + Skeleton; erro via `ErrorBoundary` + `QueryErrorResetBoundary`; vazio via `Empty` — mesmo padrão de `member/overview.tsx`.

## Skills Aplicáveis

- `shadcn`: usar componentes já instalados (`Card`, `Table`, `Dialog`, `AlertDialog`, `Badge`, `Select`, `Empty`, `Skeleton`, `CurrencyInput`, `DatePicker`); nada reconstruído à mão. Código novo segue API Base UI (`render`), exceto onde o componente existente ainda expõe `asChild` (consistência com vizinhos).
- `vercel-react-best-practices` / `vercel-composition-patterns`: composição via `extraCards` em vez de flag booleana; evitar waterfalls (queries independentes em Suspense próprio).
- `frontend-design` / `ui-ux-pro-max` / `web-design-guidelines`: estimado vs. confirmado e pago vs. pendente com ícone + texto (não só cor); foco visível; labels.

## Interfaces e Contratos

Todas com `authMiddleware`. Valores em centavos; datas `YYYY-MM-DD`; `month` 0-based.

| Método | Rota | Body / Query | Resposta | RFs |
| --- | --- | --- | --- | --- |
| POST | `/api/fixed-expenses` | `{ memberId, name, dueDay(1–31), firstDueDate, installmentsCount(1–480), amount>0 }` | 201 `{ fixedExpense: { id } }` / 400 | 1–3, 6 |
| GET | `/api/fixed-expenses` | — | `{ fixedExpenses: FixedExpenseSummary[] }` | 12, 13 |
| GET | `/api/fixed-expenses/:id` | — | `{ fixedExpense: FixedExpenseSummary, installments: Installment[] }` / 404 | 14 |
| PATCH | `/api/fixed-expenses/:id` | `{ name?, memberId? }` | 200 / 400 / 404 | 9 |
| DELETE | `/api/fixed-expenses/:id` | — | 200 / 404 | 15 |
| PATCH | `/api/fixed-expenses/:id/installments/:number` | `{ amount?, paid? }` (ao menos um) | 200 / 404 | 7, 8, 10, 17 |
| POST | `/api/fixed-expenses/:id/pay-overdue` | — | `{ updated: number }` / 404 | 11 |
| GET | `/api/fixed-expenses/members/:memberId` | `?month&year` | `{ items: MemberFixedExpenseItem[] }` | 16, 18 |

```ts
type FixedExpenseSummary = {
  id; name; memberId; memberName; dueDay; firstDueDate; installmentsCount; createdAt
  paidCount; paidAmount; remainingAmount; hasEstimatedRemaining
  nextInstallment: { number; dueDate; amount; isEstimated } | null
}
type Installment = { number; dueDate; amount; isEstimated; paidAt: string | null }
type MemberFixedExpenseItem = {
  fixedExpenseId; name; installmentsCount
  installment: Installment
}
```

## Modelo de Dados

Novo arquivo `api/src/db/schema/fixed-expenses.ts`, exportado em `schema/index.ts`:

- `fixed_expenses`: `id text pk (uuidv7)`, `user_id → users.id cascade`, `member_id → members.id cascade`, `name text`, `due_day int`, `first_due_date date`, `installments_count int`, `created_at timestamp default now`. Índices: `user_id`, `member_id`.
- `fixed_expense_installments`: `id text pk`, `fixed_expense_id → fixed_expenses.id cascade` (RF-15), `number int`, `due_date date`, `amount int`, `is_estimated boolean default true`, `paid_at timestamp null`, `created_at`. `uniqueIndex(fixed_expense_id, number)`, índice em `due_date`.

Aplicar com `npx drizzle-kit push` em `api/` (banco tem dados; só adiciona tabelas — sem risco às existentes).

## Pontos de Integração

- `users` / `members` (FK + validação de posse). Membro soft-deleted: despesas continuam na tela própria, mas a aba do membro não é acessível; nenhuma ação extra.
- `app.ts`: `app.register(fixedExpensesModule)`.
- Web: `app-sidebar.tsx`, `member/components/purchases-by-card.tsx`, `routeTree.gen.ts` (gerado pelo plugin do router).
- Nenhuma integração com faturas, limite, coberturas, pagamentos de membro, métricas ou IA.

## Análise de Impacto

- Código existente alterado: `schema/index.ts`, `app.ts`, `app-sidebar.tsx`, `purchases-by-card.tsx` (prop opcional + condição do empty state). Risco baixo: view pública não muda; sem `extraCards` o comportamento é idêntico.
- `Details` do membro (RF-20): soma cartões + parcelas do mês via `features/member/lib/build-spend-stats.ts` (puro, testado); reaproveita o cache de `useMemberFixedExpenses` (mesma query key do carrossel, sem request extra). Observação: sem filtro, cada cartão usa sua competência de fatura e as despesas fixas usam o mês calendário corrente.

## Estratégia de Testes

**api (vitest)**
- `domain/schedule.spec.ts`: 37 parcelas de 2026-01-07 → última 2029-01-07; dia 31 em fevereiro/ano bissexto → último dia; parcela 1 confirmada e demais estimadas; `propagateEstimate` não toca confirmadas nem anteriores; `summarize` com caso real (11 pagas, próxima = 12 de 2026-12-07 estimada em 208084).
- Use cases com repo mockado (padrão `makeRepo`): create rejeita membro de outro usuário; update-installment com `amount` chama propagação e marca confirmado; `paid=false` limpa `paidAt`; recurso de outro usuário → `FixedExpenseNotFoundError`; member-fixed-expenses usa mês corrente sem parâmetros.
- `http/routes.spec.ts`: validação de body (dueDay fora de 1–31, installmentsCount 0, amount ≤ 0, PATCH de parcela vazio → 400).

**web (vitest + Testing Library, se disponível no web)**: `schedule-preview.ts` (data da última parcela). Componentes validados via QA manual/Playwright.

## Observabilidade

Controllers seguem o padrão: erros de domínio → 400/404 com mensagem PT-BR; inesperados → `log.error(err)` + 500 genérico. O plugin `observability` existente já cobre latência/erros por rota.

## Comandos de Verificação

- API: `cd api && npx vitest run` e `npx tsc --noEmit`
- Schema: `cd api && npx drizzle-kit push`
- Web: `cd web && npx tsc -b` e `npx biome check src`
