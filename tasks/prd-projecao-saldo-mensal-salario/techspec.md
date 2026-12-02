# Tech Spec — Projeção de Saldo Mensal pelo Salário

> PRD: `tasks/prd-projecao-saldo-mensal-salario/prd.md`. Esta spec descreve COMO. Requisitos referenciados por `RF-N`.

## Visão Geral da Arquitetura

Novo módulo vertical `api/src/modules/income/` com o cadastro de renda (salário com vigência, descontos fixos, rendas extras, "meu membro") e o endpoint de projeção. A projeção **não persiste nada**: lê na hora os dados existentes (RF-8) — parcelas de cartão do membro por fatura (`installments` → `invoices`) e parcelas de despesa fixa (`fixed_expense_installments`) — e combina com a renda numa função de domínio pura (`buildProjection`), testada com vitest.

Web: nova feature `web/src/features/projection/` com rota `/_app/projection` (resumo, seletor de cenário, gráfico Recharts, tabela, detalhamento por mês) e dialogs de configuração de renda/extras. Sugestões de valor de extras (RF-5) são funções puras no web.

Fluxo: web (TanStack Query) → `GET /api/income/projection?month&year` → use case → repositório (3 consultas agregadas) → `buildProjection` → JSON com os dois cenários.

## Desenho dos Componentes

### API (Fastify/Drizzle)

```
modules/income/
  domain/
    projection.ts (+ .spec)        # buildProjection, netSalaryFor, monthSequence
    errors/income.errors.ts
    repositories/income.repository.interface.ts
  application/use-cases/
    get-income/                    # settings + salários + descontos + extras
    update-income-settings/        # meu membro (RF-3)
    manage-income-records/         # CRUD salário (upsert por vigência), descontos, extras — RF-1, RF-2, RF-4, RF-6
    get-projection/                # RF-7..RF-13
  http/{routes.ts, dto/income.dto.ts, controllers/income.controller.ts}
  infra/income.repository.ts
  index.ts
```

**Desvio consciente do padrão "um use case/controller por ação":** as 8 ações de CRUD são repasses ao repositório (escrita já filtrada por `userId`; `false` = não encontrado), então ficam em `ManageIncomeRecordsUseCase` e em um único `IncomeController.run()` que mapeia erros. **Regra de corte:** quando uma ação ganhar regra de negócio própria, ela sai para um use case dedicado. Use cases com regra (`GetIncome`, `UpdateIncomeSettings`, `GetProjection`) já são separados.

**Limitações registradas:** descontos não têm vigência (valem para todos os meses); renda líquida pode ser negativa se os descontos superarem o bruto (exibida como está).

**Impostos (`domain/payroll-taxes.ts`)**: `computeInss` (faixas 2026 da Portaria MPS/MF nº 13/2026, arredondamento por faixa, teto R$ 8.475,55), `computeIrrf` (base = bruto − max(INSS + dependentes × 189,59, simplificado 607,20); tabela mensal desde mai/2025; redutor da Lei 15.270/2025 sobre o rendimento bruto), `computePayslip`, `estimateExtraIncomes` (13º: 1ª parcela = metade bruta, 2ª = metade − INSS − IRRF do 13º integral; férias: líquido(bruto×4/3) − líquido(bruto)). Tabelas versionadas por ano; ano sem tabela usa a mais recente anterior. `income_settings` ganha `calculate_taxes` (default true) e `dependents` (default 0). `GET /api/income` devolve `payslip` e `estimates` por vigência; a projeção devolve `salaryGross`, `inss`, `irrf`, `deductions` por mês. `POST /api/income/extras` recebe `entries[]` e grava todas num único INSERT (13º atômico).

**Férias por período (`domain/vacation.ts`)**: `extra_incomes.start_date/end_date`; `vacationPaymentMonth` (início − 2 dias) é derivado no servidor; `computeMonthPayslip` reduz o salário a (30 − dias de férias no mês)/30 e calcula o INSS do mês sobre salário + parcela de férias do mês, menos o INSS já retido no recibo. `GET /api/income/vacation-estimate?startDate&endDate` devolve dias, mês de pagamento e bruto/INSS/IRRF/líquido sugerido. Projeção expõe `workedDays` e `salaryNetWithoutExtras` (cenário sem extras ignora as férias por inteiro).

**Fluxo de caixa**: `income_settings.income_pays_next_month`; `buildProjection({ incomeLagMonths })` usa a renda (salário, férias, extras) de M−1 para as contas de M e expõe `incomeMonth/incomeYear`.

**Formulários de renda** usam estado local (`useState`) em vez de react-hook-form: são poucos campos controlados com sugestões recalculadas a cada troca de tipo/período; o conteúdo dos dialogs só monta quando abertos.

**Domínio (`projection.ts`)**
- `monthSequence(startMonth, startYear, count)` → `{ month, year }[]` (month 0-based, padrão do repo).
- `netSalaryFor(month, year, salaries, deductionsTotal)` → bruto da vigência mais recente com `effective <= mês` menos descontos; `0` se nenhuma vigência (RF-2).
- `buildProjection({ months, salaries, deductionsTotal, extras, cardTotals, fixedExpenseTotals })` → por mês: `salaryNet`, `extras[]`, `cards[]` (por cartão), `fixedExpenses[]` (com `isEstimated`), `expensesTotal`, `hasEstimated`, `resultWithExtras`, `resultWithoutExtras`, `cumulativeWithExtras`, `cumulativeWithoutExtras` (RF-7, RF-9, RF-10, RF-12, RF-13). Acumulado começa em 0 no primeiro mês exibido.

**Repositório — consultas da projeção** (intervalo de 12 meses, `userId` sempre no filtro):
- `sumCardInstallmentsByMonth(memberId, userId, from, to)`: `SUM(installments.amount)` agrupado por `cards.id, cards.name, invoices.month, invoices.year`, com **os mesmos joins/filtros** de `members.repository.findPurchasesGroupedByCard` (purchaseMembers do membro, `number` entre `startInstallment` e `COALESCE(endInstallment, installmentsCount)`, `cards.ownerUserId = userId`) — garante que o total do mês bate com a aba do membro. Competência = mês/ano da fatura (mês de vencimento).
- `listFixedExpenseInstallments(memberId, userId, fromDate, toDate)`: parcelas de `fixed_expense_installments` por `due_date`, com nome e `is_estimated`.
- `getIncome(userId)`: settings, salários, descontos, extras.

**Meu membro (RF-3)**: `income_settings.member_id`; se nulo, o use case resolve o membro ativo do usuário com `relationship` ilike `'titular'`; sem nenhum, a projeção retorna despesas vazias e `memberId: null`.

### Web (React/Vite)

```
features/projection/
  api/  get-income, get-projection, mutations, schemas
  hooks/ use-income, use-projection, use-income-mutations
  lib/  extra-income-suggestions.ts (+ .spec)   # RF-5
        scenario.ts (+ .spec)                    # seleciona campos do cenário; resumo (RF-16)
  components/
    projection-page.tsx        # resumo + cenário + navegação de período (RF-11, RF-12, RF-16)
    projection-summary.tsx
    projection-chart.tsx       # Recharts via ui/chart (RF-15)
    projection-table.tsx       # RF-14, linha clicável → detalhe (RF-17)
    month-detail-sheet.tsx     # RF-17
    income-settings-dialog.tsx # salário, vigência, descontos, meu membro (RF-1..RF-3)
    extra-income-dialog.tsx    # tipo → sugestão editável (RF-4..RF-6)
    extra-incomes-list.tsx
routes/_app/projection.tsx
```
- Cenário em estado de URL (`nuqs`, `?scenario=with|without`) + período (`?month&year`), como `usePurchasesFilter`.
- Query keys: `['income']`, `['projection', month, year]`. Mutações de renda invalidam ambas. A projeção **também** deve refletir mutações de compras/despesas fixas (RF-8): `staleTime: 0` + `refetchOnMount: 'always'` na projeção (a tela recalcula ao ser aberta) e as mutações de `fixed-expenses` passam a invalidar `['projection']`.
- Menu lateral: "Projeção" (`ChartNoAxesCombined`).

## Skills Aplicáveis

- `shadcn`: `Card`, `Table`, `Dialog`, `Sheet`, `Select`, `Tabs`/`ToggleGroup`-like via `Tabs` para cenário, `Badge`, `Empty`, `Skeleton`, `CurrencyInput`, `ui/chart` (Recharts 2.15.4). Primitivos atuais ainda são Radix → `asChild` por consistência com vizinhos.
- `vercel-react-best-practices`: cálculo de cenário com funções puras e `useMemo`; sem waterfalls (projeção e renda em queries paralelas).
- `frontend-design` / `ui-ux-pro-max` / `web-design-guidelines` / `dataviz`: sobra/falta com cor + sinal + texto; gráfico com tabela como alternativa textual; contraste AA.

## Interfaces e Contratos

Todas com `authMiddleware` e `schemaErrorFormatter` (mensagens PT-BR). Centavos; `month` 0-based.

| Método | Rota | Body / Query | RFs |
| --- | --- | --- | --- |
| GET | `/api/income` | — → `{ settings: { memberId, memberName }, salaries[], deductions[], extras[] }` | 1–6 |
| PUT | `/api/income/settings` | `{ memberId }` | 3 |
| PUT | `/api/income/salaries` | `{ grossAmount, effectiveMonth, effectiveYear }` (upsert por vigência) | 1, 2 |
| DELETE | `/api/income/salaries/:id` | — | 2 |
| POST / PATCH / DELETE | `/api/income/deductions[/:id]` | `{ name, amount }` | 1 |
| POST / PATCH / DELETE | `/api/income/extras[/:id]` | `{ kind, month, year, amount, description? }` | 4, 6 |
| GET | `/api/income/projection` | `?month&year` (início; padrão mês corrente) → `{ memberId, months: ProjectionMonth[] }` | 7–13 |

```ts
type ProjectionMonth = {
  month: number; year: number
  salaryNet: number
  extras: { id: string; kind: ExtraKind; description: string | null; amount: number }[]
  cards: { cardId: string; name: string; amount: number }[]
  fixedExpenses: { fixedExpenseId: string; name: string; amount: number; isEstimated: boolean }[]
  extrasTotal: number; expensesTotal: number; hasEstimated: boolean
  resultWithExtras: number; resultWithoutExtras: number
  cumulativeWithExtras: number; cumulativeWithoutExtras: number
}
type ExtraKind = 'vacation' | 'thirteenth' | 'fgts_birthday' | 'other'
```

## Modelo de Dados

Novo `api/src/db/schema/income.ts`, exportado em `schema/index.ts`:
- `income_settings`: `user_id` pk → users (cascade), `member_id` → members (set null), `updated_at`.
- `salaries`: `id`, `user_id` (cascade), `gross_amount int`, `effective_month int (0-11)`, `effective_year int`, `created_at`; `uniqueIndex(user_id, effective_year, effective_month)`.
- `income_deductions`: `id`, `user_id` (cascade), `name text`, `amount int`, `created_at`.
- `extra_incomes`: `id`, `user_id` (cascade), `kind` enum `extra_income_kind`, `description text null`, `month int`, `year int`, `amount int`, `created_at`; índice `(user_id, year, month)`.

Aplicar com `npx drizzle-kit push` (só cria tabelas/enum).

## Pontos de Integração

- Leitura de `cards`, `invoices`, `installments`, `purchase_members`, `purchases`, `members`, `fixed_expenses`, `fixed_expense_installments` (somente leitura).
- `app.ts`: `app.register(incomeModule)`.
- Web: `app-sidebar.tsx`, `use-fixed-expense-mutations.ts` (invalidar `['projection']`), `routeTree.gen.ts`.

## Análise de Impacto

Sem alteração de comportamento existente; só leituras novas e uma invalidação extra no web. Risco: divergência entre o total de cartões da projeção e o da aba do membro → mitigado reutilizando exatamente os mesmos filtros de join e coberto por teste de domínio + smoke real.

## Estratégia de Testes

- **api/domain** `projection.spec.ts`: sequência de meses cruzando ano; vigência de salário (mudança no meio do período, sem vigência → 0); descontos; extras por mês; resultado e acumulado nos dois cenários; `hasEstimated`; caso real (líquido 770126; 13º 385063 em nov/dez melhora o resultado exatamente nesse valor).
- **api/use cases** com repo mockado: resolução de "meu membro" (setting → titular → nulo), posse em update/delete de extras/descontos/salários, período padrão.
- **api/routes.spec**: validações (valores ≤ 0, mês fora de 0–11, kind inválido) com mensagens PT-BR.
- **web/lib**: `extra-income-suggestions.spec.ts` (13º = 2×50%, férias = 1/3, FGTS sem sugestão), `scenario.spec.ts` (resumo: maior falta, total extras, acumulado final por cenário).
- Smoke real no banco com os dados do usuário.

## Observabilidade

Padrão do módulo: erros de domínio → 400/404 PT-BR; inesperados → `log.error` + 500. Consultas agregadas cobertas pelo log de slow query existente.

## Comandos de Verificação

- API: `cd api && npx vitest run && npx tsc --noEmit && npx biome check src/modules/income`
- Schema: `cd api && npx drizzle-kit push`
- Web: `cd web && npx tsc -b && npx biome check src/features/projection && npx vitest run`
