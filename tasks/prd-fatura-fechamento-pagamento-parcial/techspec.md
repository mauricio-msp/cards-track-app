# Tech Spec — Fechamento manual, pagamento parcial e status da fatura

> PRD: `tasks/prd-fatura-fechamento-pagamento-parcial/prd.md`. Esta spec descreve COMO. Referencie os requisitos por `RF-N`, não os recopie.

## Visão Geral da Arquitetura

Hoje a competência de uma compra é calculada de forma **pura** por `calculateInvoiceCompetence(date, dueDay, closingOffsetDays)` (`api/src/utils/calculate-invoice-competence.ts`), e a coluna `invoices.status` existe mas **não é mantida** por nenhum fluxo. O limite usado é a soma das parcelas (`kind = 'purchase'`) em faturas `>=` período-alvo (`resolveTargetPeriod`, baseado no vencimento) — ou seja, o app já assume "fatura vencida = paga".

A feature introduz três peças:

1. **Fechamento manual por fatura** — nova coluna `invoices.closed_at`. Um resolvedor de competência *manual-aware* (`resolveInvoiceCompetence`) envolve o cálculo puro atual e passa a ser usado por todos os pontos que decidem "em qual fatura cai a data X". Fechar/reabrir realoca parcelas entre a fatura fechada (C) e a seguinte (C+1).
2. **Pagamento parcial** — nova tabela `invoice_payments` ligada à fatura. Total líquido = bruto − pagamentos; limite usado desconta pagamentos de faturas `>=` período-alvo.
3. **Status derivado** — função de domínio pura `computeInvoiceStatus` (Aberta/Fechada/Paga) calculada on-read; nada é persistido como status.

Backend em um **novo módulo** `api/src/modules/invoices/` (decisão do usuário). Web estende `web/src/features/credit-card/` (detalhe do cartão, card "Total da Fatura") e o `CardsNav` da sidebar.

Fluxo: web (TanStack Query) → `/api/cards/:cardId/invoice/*` → use-cases `invoices` → `InvoicesRepository` (Drizzle) + helpers compartilhados de fatura.

## Desenho dos Componentes

### API (Fastify/Drizzle)

**Utilitários puros (`api/src/utils/`)**
- `invoice-dates.ts`:
  - `naturalClosingDate(month, year, dueDay, closingOffsetDays): Date` — `new Date(year, month, dueDay) − offset dias` (mesma regra usada dentro de `calculateInvoiceCompetence`).
  - `addMonths({month, year}, n)` — substitui os `while (m > 11)` espalhados nos novos códigos.
  - `toDateOnly(d): string` (`YYYY-MM-DD`, horário local).
- `resolve-invoice-competence.ts`:
  ```ts
  type ManualClosing = { month: number; year: number; closedAt: string } // YYYY-MM-DD
  resolveInvoiceCompetence(date, card: {dueDay, closingOffsetDays}, closings: ManualClosing[])
  ```
  Algoritmo: `c = calculateInvoiceCompetence(date, …)`; enquanto existir closing para `c` e `toDateOnly(date) >= closedAt`, `c = addMonths(c, 1)`. Sem closings, o resultado é idêntico ao atual (garante não-regressão).

**Queries compartilhadas (`api/src/db/queries/invoices.ts`)** — usadas por `invoices`, `purchases`, `cards` e pelo job, para não duplicar:
- `findManualClosings(db | tx, cardId): Promise<ManualClosing[]>` — `closed_at IS NOT NULL`.
- `getOrCreateInvoice(tx, { cardId, month, year, dueDay })` — extrai o padrão "select → insert" que hoje está repetido em `purchases.repository.ts`, `cards.repository.ts` e no job. Os call sites antigos **não** precisam migrar nesta feature (fora de escopo), só os novos.
- `findPaymentsTotalFromPeriod(db, cardId, month, year): Promise<number>` — soma de `invoice_payments` em faturas `>=` período.

**Domínio (`modules/invoices/domain/`)**
- `invoice-status.ts` — `computeInvoiceStatus({ month, year, card, closedAt, grossTotal, paymentsTotal, today })` → `{ status: 'open'|'closed'|'paid', closingDate, closedManually, dueDate }`. Regras (RF-18, decisão "vencida OU quitada"):
  1. `paid` se `today > dueDate` **ou** (`grossTotal > 0` e `paymentsTotal >= grossTotal`);
  2. senão `closed` se `today >= closingDate` (`closingDate = closedAt ?? naturalClosingDate`);
  3. senão `open`.
  `today > dueDate` compara por dia, coerente com `resolveTargetPeriod` (`now.getDate() > dueDay`).
- `errors/invoices.errors.ts`: `InvoiceNotOpenError` (409), `InvoiceNotManuallyClosedError` (409), `InvoiceReopenWindowExpiredError` (409), `PaymentExceedsInvoiceTotalError` (400), `InvoicePaymentNotFoundError` (404), `CardNotFoundError` reaproveitado de `cards`.
- `repositories/invoices.repository.interface.ts`.

**Use-cases (`modules/invoices/application/use-cases/`)**, cada um com `*.use-case.spec.ts` (padrão de mocks `vi.fn()` dos specs de `cards`):

| Use-case | Responsabilidade | RF |
| --- | --- | --- |
| `get-invoice` | Resolve período (query `month/year` ou `resolveTargetPeriod`), carrega bruto (`findMonthTotalAmount`, mesma regra do card "Total da Fatura"), pagamentos, `closedAt`; devolve status + flags `canClose`, `canReopen`, `canAddPayment` | RF-13, RF-16, RF-17–21 |
| `get-close-preview` | Fatura aberta C = `resolveInvoiceCompetence(today)`; conta compras afetadas | RF-7 |
| `close-invoice` | Fecha C hoje e realoca | RF-1–5, RF-8 |
| `reopen-invoice` | Desfaz o fechamento de `{month, year}` | RF-6 |
| `create-invoice-payment` | Pagamento na fatura aberta C | RF-9–12 |
| `update-invoice-payment` / `delete-invoice-payment` | Só se a fatura do pagamento ainda for a aberta | RF-14 |

**Algoritmo `close-invoice`** (transação única):
1. `card` do dono; `closings = findManualClosings`; `today = toDateOnly(now)`.
2. `C = resolveInvoiceCompetence(today, card, closings)`; `natural = naturalClosingDate(C)`. Se `today >= natural` → `InvoiceNotOpenError` (RF-8, defensivo).
3. `getOrCreateInvoice(C)` e `UPDATE invoices SET closed_at = today`.
4. Compras afetadas: `purchases` com `invoice_id = C.id`, `kind = 'purchase'` (empréstimos seguem data de cobrança, não fechamento), `purchase_date >= today` e `< natural`.
5. Para cada uma: parcelas **não antecipadas** (`anticipated_at IS NULL`, decisão do usuário) de todos os `purchase_members` da compra movem `+1` mês (`getOrCreateInvoice` da fatura destino); `purchases.invoice_id = C+1`.
6. Retorna `{ month, year, closedAt, affectedPurchases }`.

**Algoritmo `reopen-invoice`**:
1. Fatura `{month, year}` precisa ter `closed_at` (`InvoiceNotManuallyClosedError`) e `today < natural(C)` (`InvoiceReopenWindowExpiredError` — depois do fechamento previsto, reabrir não muda nada).
2. Compras de C+1 com `kind = 'purchase'`, `purchase_date >= closed_at` e `< natural(C)` → parcelas não antecipadas movem `−1`; `purchases.invoice_id = C`. Isso inclui compras lançadas **depois** do fechamento dentro da janela — corretas, porque passam a pertencer a C.
3. `closed_at = NULL`.

Determinístico, sem coluna extra de rastreio: o conjunto revertido é derivado de `purchase_date` + janela.

**Pagamentos**: `create` valida `amount > 0`, `paidAt <= today`, e `paymentsTotal + amount <= grossTotal` (RF-12). `update` revalida o mesmo excluindo o próprio pagamento. A fatura-alvo é sempre a aberta C (o servidor decide; o cliente não manda mês).

**Alterações em módulos existentes**
- `cards.repository.ts`:
  - Limite líquido (RF-11): o repo devolve o bruto (`findTotalAmountUsed`) e o total pago (`findPaymentsTotalFromPeriod`); o use-case `get-total-amount-used` aplica `netLimitUsed` (`utils/net-limit-used.ts`, `max(0, usado − pago)`) — regra testável sem banco (decisão da task 4.0).
  - `mapPurchaseRows`: `targetBill` via `resolveInvoiceCompetence` (precisa receber os closings).
  - `findAll` estendido para `GetCardsUseCase` devolver `currentInvoice` por cartão (ver contratos).
- `purchases`:
  - `create-purchase` → `resolveFirstInvoice` recebe closings (repo ganha `findManualClosings`).
  - `anticipate-purchase` e `revert-anticipation` → âncora por `resolveInvoiceCompetence`.
  - `purchases.repository.ts#relocateInstallmentsToCurrentInvoice` (linha ~348) → idem.
  - `create-purchase` (checagem de limite) aplica o mesmo `netLimitUsed` sobre `getTotalUnpaid` e `getPaymentsTotalFromPeriod`.
  - Se `update-purchase` recalcular a fatura ao mudar `purchaseDate`, usar o resolvedor (verificar na task).
- `jobs/ensure-subscription-purchases.job.ts` → resolvedor com closings por cartão.
- `income` (projeção, decisão "saída na data do pgto"; implementação da task 5.0): a projeção modela só a **cota do membro da projeção** em cada fatura, mas o pagamento parcial é sobre a fatura inteira (RF-15). `income.repository#listInvoicePayments` lê os pagamentos das faturas do período e a função pura `allocateInvoicePayments` (`domain/cashflow.ts`) aloca-os à cota **do mais antigo para o mais novo, cada um limitado ao que resta da cota**: cada parte vira `CashEvent` `type: 'card'`, `label: 'Pagamento antecipado — <cartão>'`, `date = paidAt` (no mês da data do pagamento); o restante da cota fica no vencimento; fatura quitada sai da lista; o **excedente acima da cota é descartado** (pagou parte de outros membros, que a projeção não modela) — a soma do mês continua igual à cota. Pagamentos com data ≤ `balanceDate` são filtrados pelo `upcoming` existente (já estão no saldo inicial) e a fatura no vencimento segue líquida. Um pagamento pode, portanto, aparecer na projeção com valor menor que o registrado — comportamento esperado, não bug.
- `ai/infra/chat-snapshot.repository.ts`: se expõe total de fatura/limite, usar os valores líquidos (verificar).
- `utils/is-bill-closed.ts`: não tem callers — não alterar.

### Web (React/Vite)

Arquivos em `web/src/features/credit-card/`:

- **api/** (padrão `apiRequest` + Zod parse): `get-invoice.ts`, `get-close-preview.ts`, `close-invoice.ts`, `reopen-invoice.ts`, `create-invoice-payment.ts`, `update-invoice-payment.ts`, `delete-invoice-payment.ts`; `get-cards.ts` ganha `currentInvoice` no schema.
- **hooks/invoice/**: `use-invoice(cardId)` (`useSuspenseQuery`, key `['cards', cardId, 'invoice', month, year]`, mês/ano de `usePurchasesFilter`), `use-close-preview` (`useQuery` com `enabled` só com o diálogo aberto), mutations `use-close-invoice`, `use-reopen-invoice`, `use-create/update/delete-invoice-payment`. Toda mutation invalida `['cards']` (cobre detalhe, compras, totais, limite e lista) e a key da projeção.
- **components/invoice/**:
  - `invoice-status-badge.tsx` — `Badge` shadcn com **ícone + texto** (RF-17; a11y: não só cor). Open = `LockOpen`, Closed = `Lock`, Paid = `CheckCircle2`.
  - `invoice-closing-info.tsx` — "Fecha em X dias (DD/MM)" / "Fechou em DD/MM · manual" (RF-21). Formatação via função pura `formatClosingInfo(invoice, today)` em `lib/` (testável).
  - `close-invoice-dialog.tsx` / `reopen-invoice-dialog.tsx` — `AlertDialog` com preview (data efetiva, nº de compras afetadas) e estados loading/erro (RF-7).
  - `invoice-payment-dialog.tsx` — form `react-hook-form` + Zod (padrão `hooks/forms`), `CurrencyInput` e `DatePicker` existentes (default hoje); serve criar e editar.
  - `invoice-payments-list.tsx` — lista de pagamentos com `DropdownMenu` editar/excluir (excluir via `AlertDialog`); somente leitura quando `canAddPayment = false` (RF-16).
- **Alterações**:
  - `details.tsx`: footer passa a mostrar `InvoiceStatusSummary` (badge + info de fechamento da fatura do filtro, com Suspense próprio) e, ao lado do status (PRD: ação "junto ao status da fatura atual"), os botões "Fechar fatura" (se `canClose`) / "Reabrir" (se `canReopen`) / "Ver fatura aberta" (fatura fechada aguardando vencimento) — decisão da task 7.0, no lugar do `DropdownMenu` no header.
  - `total-amount.tsx`: mostra bruto, "Pago antecipado" e **A pagar** (líquido) em destaque; botão "Pagar parte da fatura" (se `canAddPayment`) e lista de pagamentos.
  - `components/navigates/cards-nav.tsx`: badge compacto do `currentInvoice.status` ao lado do nome, com `sr-only` do texto completo (RF-20).
- Composição em vez de props booleanas: os diálogos recebem `children` como trigger (mesmo padrão de `UpdateCardForm`).
- Primitivos novos seguem **Base UI** (`render` em vez de `asChild`).

## Skills Aplicáveis

| Skill | Onde aplica |
| --- | --- |
| `shadcn` (+ `rules/base-vs-radix.md`) | `Badge`, `AlertDialog`, `Dialog`, `DropdownMenu`, `Field`; não recriar primitivos; API base (`render`). |
| `frontend-design`, `ui-ux-pro-max` | Hierarquia do card "Total da Fatura" (líquido em destaque), cores dos status coerentes com o tema. |
| `web-design-guidelines` | Status por texto+ícone, foco nos diálogos, `aria-label` nos botões de ícone, valores monetários legíveis por leitor de tela. |
| `vercel-react-best-practices` | Suspense/ErrorBoundary já usados no `Overview`; evitar waterfalls (preview só com diálogo aberto). |
| `vercel-composition-patterns` | Diálogos com `children` trigger; sem `isEditing`/`isReadonly` empilhados — modo derivado de `canAddPayment`. |
| `superpowers:test-driven-development` | Domínio puro e use-cases da API (instrução do `api/CLAUDE.md`). |
| `security-review` | Rotas novas: ownership do cartão em toda query (padrão `findById(id, userId)`), validação Zod nas bordas. |

Sem desvios.

## Interfaces e Contratos

Todas com `preHandler: [authMiddleware]`, `params: { cardId: z.string().uuid() }`, erros `{ message }` (400/404/409/500), tag Swagger `Invoices`.

```ts
// Tipo compartilhado de resposta
InvoiceDto = {
  month: number; year: number
  status: 'open' | 'closed' | 'paid'
  dueDate: string          // YYYY-MM-DD
  closingDate: string      // efetiva (manual ou prevista)
  naturalClosingDate: string
  closedManually: boolean
  grossTotal: number       // centavos
  paymentsTotal: number
  netTotal: number         // max(0, grossTotal − paymentsTotal): o bruto pode cair após um pagamento (compra excluída ou fechamento manual); a fatura fica quitada, nunca negativa
  payments: { id: string; amount: number; paidAt: string }[]
  canClose: boolean; canReopen: boolean; canAddPayment: boolean; canEditPayments: boolean // (task 8.0) editar/excluir enquanto a fatura é a aberta, mesmo quitada   // canAddPayment = fatura aberta e ainda não quitada
}
```

| Método | Rota | Request | Response | RF |
| --- | --- | --- | --- | --- |
| GET | `/api/cards/:cardId/invoice` | query `cardPeriodQueryDto` | `{ invoice: InvoiceDto }` | 13, 16–21 |
| GET | `/api/cards/:cardId/invoice/close-preview` | — | `{ month, year, closingDate, naturalClosingDate, affectedPurchases }` | 7 |
| POST | `/api/cards/:cardId/invoice/close` | — | `{ month, year, closedAt, affectedPurchases }` | 1–5, 8 |
| POST | `/api/cards/:cardId/invoice/reopen` | `{ month, year }` | `{ month, year, affectedPurchases }` | 6 |
| POST | `/api/cards/:cardId/invoice/payments` | `{ amount: int>0, paidAt: YYYY-MM-DD }` | 201 `{ payment }` | 9–12 |
| PATCH | `/api/cards/:cardId/invoice/payments/:paymentId` | `{ amount?, paidAt? }` | `{ payment }` | 14 |
| DELETE | `/api/cards/:cardId/invoice/payments/:paymentId` | — | `{ message }` | 14 |

> Close/reopen devolvem só o resultado da operação (decisão da task 3.0): o web invalida `['cards']` e refaz `GET /invoice`, evitando acoplar a montagem da fatura (que ganha pagamentos na 4.0) a essas ações. `canReopen` é `false` enquanto a fatura seguinte também estiver fechada manualmente (reopen responde 409 nesse caso).

Alterado — `GET /api/cards`: cada card ganha `currentInvoice: { status, closingDate, closedManually } ` (período `resolveTargetPeriod`) — RF-20.
Alterado — `GET /api/cards/:cardId/total-amount-used`: valor já líquido de pagamentos — RF-11. `month-total-amount` **continua bruto** (o líquido vem de `/invoice`).

## Modelo de Dados

```ts
// api/src/db/schema/invoices.ts — nova coluna
closedAt: date('closed_at'), // null = fecha pela regra do cartão; preenchido = fechamento manual (YYYY-MM-DD)

// api/src/db/schema/invoice-payments.ts — nova tabela (exportar em schema/index.ts)
invoicePayments = pgTable('invoice_payments', {
  id: text('id').primaryKey().$defaultFn(() => uuidv7()),
  invoiceId: text('invoice_id').notNull().references(() => invoices.id, { onDelete: 'cascade' }),
  amount: integer('amount').notNull(),          // centavos
  paidAt: date('paid_at').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, t => [index('invoice_payments_invoice_id_idx').on(t.invoiceId)])
```

- `date` (não `timestamp`) para comparar direto com `purchases.purchase_date` sem fuso.
- `invoices.status` permanece legado/não mantido; status é sempre derivado.
- Aplicar com **`pnpm db:push`** (`drizzle-kit push`), não migrate. **Atenção:** o working tree tem outras mudanças de schema não commitadas (`purchases.ts`, `installments.ts`, …); o push aplica o diff inteiro — revisar o plano do push antes de confirmar.
- Mudanças são aditivas (coluna nullable + tabela nova): sem backfill; dados existentes ficam com comportamento idêntico.

## Pontos de Integração

- **Auth**: `authMiddleware` + ownership via `cards.owner_user_id` em todo use-case.
- **Antecipação de parcelas** (`anticipate-purchase`, `revert-anticipation`, `reconcile-anticipations`): âncora passa a respeitar fechamento manual; parcelas antecipadas nunca são movidas por fechar/reabrir.
- **Assinaturas**: job usa o resolvedor; compras de assinatura são `kind = 'purchase'` e entram na realocação.
- **Rateio/membros** (`member-payments`, `get-invoice-payment-summary`): **não** consideram `invoice_payments` (RF-15). Como a realocação move parcelas de membros entre meses, o resumo por membro reflete o mês novo — comportamento esperado.
- **Projeção** (`income`): ver acima.

## Análise de Impacto

| Área | Mudança | Risco |
| --- | --- | --- |
| Competência (6 call sites) | Troca por `resolveInvoiceCompetence` | Alto — base de tudo. Mitigação: sem closings o resultado é idêntico (teste de equivalência com tabela de datas). |
| Limite (`findTotalAmountUsed`, `getTotalUnpaid`) | Desconta pagamentos | Médio — pagamento > parte "purchase" (fatura com empréstimo) poderia zerar demais; `max(0, …)` evita negativo. |
| Realocação | Move parcelas entre faturas | Alto — integridade. Transação única; testes de ida-e-volta (fechar → reabrir = estado original). |
| Job de assinaturas | Usa closings | Médio — verificar que assinatura com `billingDay` dentro da janela manual continua sendo gerada (cai em C+1), sem duplicar nem perder o mês. |
| Projeção | Pagamentos alocados à cota do membro (saída na data + fatura líquida no vencimento) | Baixo — sem pagamentos o resultado é idêntico (testado). |
| `GET /api/cards` | Campo novo | Baixo (aditivo); custo: 1 query agregada por cartão (poucos cartões). |
| Web `details`/`total-amount`/`cards-nav` | UI nova | Baixo. |

## Estratégia de Testes

**API (vitest)**
- `resolve-invoice-competence.spec.ts`: equivalência com `calculateInvoiceCompetence` sem closings (tabela de datas, virada de ano); data antes/no/depois de `closedAt`; closings encadeados C e C+1.
- `invoice-dates.spec.ts`: `naturalClosingDate`, `addMonths` em dez→jan.
- `invoice-status.spec.ts`: aberta; fechada pela regra; fechada manual; paga por vencimento; paga por pagamentos ≥ bruto; fatura sem compras (bruto 0 não vira paga antes do vencimento).
- Use-cases (repo mockado):
  - `close-invoice`: rejeita se já passou o fechamento previsto; repassa janela correta ao repo; retorna `affectedPurchases`.
  - `reopen-invoice`: rejeita sem `closed_at`; rejeita após fechamento previsto; janela correta.
  - `create/update/delete-invoice-payment`: soma ≤ bruto (inclusive no update excluindo o próprio); `paidAt` futuro rejeitado; fatura não aberta → 409; pagamento de outro cartão/usuário → 404.
  - `get-invoice`: flags `canClose/canReopen/canAddPayment` por cenário.
  - `create-purchase`: compra com data na janela manual cai em C+1.
  - `delete`/`get-total-amount-used`: limite líquido.
- Repositório (integração com banco, se o projeto tiver setup; senão, cobrir a lógica de seleção da janela como função pura): fechar com compra à vista, parcelada 3x (todas as parcelas +1), com parcela antecipada (fica), e empréstimo (não move); reabrir restaura exatamente.

**Web (vitest + `@testing-library/react`, introduzir no web)**
- `format-closing-info.spec.ts`: "Fecha em X dias", "Fecha hoje", "Fechou em DD/MM · manual".
- `invoice-status-badge.spec.tsx`: texto acessível por status.
- `invoice-payment-dialog.spec.tsx`: validação (valor > 0, ≤ restante) e submit.

## Observabilidade

- Controllers seguem o padrão atual: erros de domínio → status HTTP mapeado; inesperados → `log.error(err)` + 500 com mensagem PT-BR.
- `close-invoice`/`reopen-invoice`: `req.log.info({ cardId, month, year, affectedPurchases }, 'invoice manually closed|reopened')` — operação que move dados, útil para auditoria.
- Pagamentos: `log.info` com `cardId`, `invoiceId`, `amount` (sem dados pessoais).
- Web: erros de mutation via `toast` (sonner), padrão das outras mutations.

## Comandos de Verificação

```bash
# api/
npx vitest run
npx tsc --noEmit -p .
npx biome check src          # Biome (api/biome.json)
pnpm db:push                 # drizzle-kit push — revisar diff antes (ver Modelo de Dados)

# web/
npx tsc -b
npx biome check src          # Biome (web/biome.json); ignorar script `lint` (eslint, stale)
npx vitest run
```
