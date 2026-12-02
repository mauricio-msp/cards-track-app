# Tech Spec — Desfazer Antecipação de Parcelas

> PRD: `tasks/prd-desfazer-antecipacao-parcelas/prd.md`. Esta spec descreve COMO. Referencie os requisitos por `RF-N`, não os recopie.

## Visão Geral da Arquitetura

A antecipação atual (`PATCH /api/purchases/:pmId/anticipate`) já grava, por parcela, `installments.originalInvoiceId` (fatura de origem) e `installments.anticipatedAt`, e marca `purchase_members.anticipatedAt`. A reversão é o inverso dessa escrita — **nenhuma mudança de schema**.

Fluxo ponta a ponta:

1. Web: item da lista de compras com parcelas antecipadas exibe "Desfazer antecipação" no menu (context + dropdown) → `ActionAlertDialog` de confirmação.
2. Web chama `DELETE /api/purchases/:pmId/anticipate` via mutation TanStack Query.
3. API: `RevertAnticipationUseCase` valida posse, existência de parcelas antecipadas, fatura aberta (RF-5) e nenhuma parcela paga (RF-6); repositório reverte tudo em **uma transação** (RF-8).
4. Web invalida queries da lista/totais e mostra toast (RF-12).

Módulos afetados: `api/src/modules/purchases/` (use case, controller, rota, repo, erros) e `web/src/features/credit-card/` (api, hook, item, actions, lib).

## Desenho dos Componentes

### API (Fastify/Drizzle)

**Use case novo** `application/use-cases/revert-anticipation/revert-anticipation.use-case.ts`:

```
execute(pmId, userId): Promise<{ installmentsReverted: number; revertedAmount: number }>
  pm = repo.findPurchaseMemberWithCard(pmId, userId)        // reusa; filtra por cards.ownerUserId (RF-10)
  if !pm → PurchaseNotFoundError
  rows = repo.findAnticipatedInstallments(pmId)             // novo
  if rows.length === 0 → NoAnticipatedInstallmentsError
  if rows.some(r => r.paidAt) → AnticipatedInstallmentPaidError          (RF-6)
  { invoiceMonth, invoiceYear } = calculateInvoiceCompetence(new Date(), pm.card.dueDay, pm.card.closingOffsetDays)
  if rows.some(r => isBefore(r.invoiceYear, r.invoiceMonth, invoiceYear, invoiceMonth))
     → AnticipationInvoiceClosedError                                     (RF-5)
  reverted = repo.revertPurchaseMemberAnticipations(pmId)   // novo, transacional
  return { installmentsReverted: reverted, revertedAmount: sum(rows.amount) }
```

**Regra de "fatura fechada" (RF-5)**: `invoices.status` não é mantido pelo app (sempre `open`), então a definição é por competência: a fatura que hospeda a parcela antecipada é fechada se `(year, month)` dela é **anterior** à competência atual calculada por `calculateInvoiceCompetence(new Date(), dueDay, closingOffsetDays)` — mesmo critério usado pela antecipação para escolher a fatura destino. Comparação `year*12 + month` em helper local do use case.

**Independe do `anticipationMode`**: desfazer é permitido mesmo se o cartão estiver hoje em `none` (o reconcile já trata a troca de modo; aqui só devolvemos parcelas).

**Repositório** (`infra/purchases.repository.ts` + interface):

- `findAnticipatedInstallments(pmId): Promise<{ id: string; amount: number; paidAt: Date | null; invoiceMonth: number; invoiceYear: number }[]>` — `installments` ⨝ `invoices` (fatura **atual** da parcela) onde `purchaseMemberId = pmId` e `anticipatedAt IS NOT NULL`.
- `revertPurchaseMemberAnticipations(pmId): Promise<number>` — `db.transaction`:
  1. `UPDATE installments SET invoice_id = original_invoice_id, anticipated_at = NULL, original_invoice_id = NULL WHERE purchase_member_id = pmId AND anticipated_at IS NOT NULL AND original_invoice_id IS NOT NULL RETURNING id`;
  2. `UPDATE purchase_members SET anticipated_at = NULL, anticipate_from_installment = NULL WHERE id = pmId`;
  3. retorna nº de linhas revertidas.

  Mesmo padrão de `CardsRepository.revertAnticipationInInvoice` (cards module), mas sem filtro de fatura (RF-2: tudo da cota). Não reusar aquele método direto: pertence a outro módulo e é por âncora.

**Erros novos** em `domain/errors/purchases.errors.ts`:

| Classe | Mensagem | HTTP |
| --- | --- | --- |
| `NoAnticipatedInstallmentsError` | "Esta compra não possui parcelas antecipadas" | 404 |
| `AnticipationInvoiceClosedError` | "A fatura que recebeu as parcelas antecipadas já fechou" | 400 |
| `AnticipatedInstallmentPaidError` | "Há parcelas antecipadas já pagas; não é possível desfazer" | 400 |

**Controller** `http/controllers/revert-anticipation.controller.ts` — espelha `AnticipatePurchaseController` (mapeia erros → 404/400, `log.error` + 500 "Erro ao desfazer antecipação"). Registro em `purchases/index.ts` (`revertAnticipation`) e rota em `http/routes.ts`.

### Web (React/Vite)

- `api/revert-anticipation.ts` — `revertAnticipation({ purchaseMemberId })` via `apiRequest(..., { method: 'DELETE' })`; export em `api/index.ts`.
- `hooks/purchases/use-revert-anticipation.ts` — `useMutation`, invalida as mesmas chaves de `useAnticipatePurchase` (`['cards', cardId, 'purchases', month, year]`, `month-total-amount`, `total-amount-used`); `onSuccess` → `toast.success('Antecipação desfeita: N parcela(s) devolvida(s)')`; `onError` → `toast.error(error.message)` (RF-7, RF-12). Export em `hooks/purchases/index.ts`.
- `lib/anticipation-revert.ts` — função pura `getRevertSummary(purchase)` → `{ count, amount }` (count = `anticipatedInstallmentsCount`, amount = soma `perInstallmentAmount` dos membros × count, em reais) usada no diálogo (RF-11). Testável no ambiente node do vitest web.
- `components/purchases/purchase-actions-items.tsx` — nova prop `onRevertAnticipation?: () => void`; item `<Undo2 /> Desfazer antecipação` renderizado quando `isAnticipated` (nova prop booleana já calculada no item) no mesmo `Group` das ações de antecipação (RF-1).
- `components/purchases/purchases-item.tsx` — estado `revertOpen`/`isReverting`, handler `handleConfirmRevert`, segundo `ActionAlertDialog` (`intent="warning"`, ícone `Undo2`, título "Desfazer antecipação?", card com descrição + "Nx parcela(s) · R$ X voltarão às faturas originais", `actionLabel="Desfazer"`). Prop nova `onRevertAnticipation: (args: { purchaseMemberId: string }) => Promise<unknown>`. Texto do diálogo de antecipar troca "Esta ação não pode ser desfeita." por "Você poderá desfazer enquanto a fatura atual estiver aberta."
- `components/purchases/purchases-list.tsx` — instancia `useRevertAnticipation(cardId)` e passa `mutateAsync`.

**Estado bloqueado (RF-7)**: a lista não sabe se a fatura do mês visualizado já fechou nem se há parcela paga sem custo extra de query; a ação aparece sempre que `isAnticipated` e o servidor devolve o motivo, exibido via toast. `isAnticipated` só é verdadeiro no mês em que as parcelas antecipadas estão, então a ação naturalmente aparece no contexto certo. O diálogo fecha somente em sucesso (mesmo padrão de antecipar: `try/finally`).

## Skills Aplicáveis

- `shadcn` — usar componentes existentes (`ActionAlertDialog` sobre `alert-dialog`, `ContextMenu`/`DropdownMenu` via `PurchaseActionsItems`); nada novo a adicionar. API Base UI.
- `vercel-react-best-practices` — `PurchasesItem` é `React.memo`; passar `mutateAsync` (referência estável) como já é feito com `onAnticipate`.
- `vercel-composition-patterns` — `PurchaseActionsItems` já é composto por `components`; nova ação entra como item extra, sem proliferar variações.
- `web-design-guidelines` / `ui-ux-pro-max` — diálogo com foco gerenciado (alert-dialog do Base UI já cobre), rótulo textual + ícone, motivo de bloqueio em texto (toast), não só cor.
- `frontend-design` — não aplicável (sem tela nova).

## Interfaces e Contratos

`DELETE /api/purchases/:pmId/anticipate` — auth: `authMiddleware` (RF-10)

- Params: `{ pmId: uuid }`; sem body.
- 200: `{ message: string; installmentsReverted: number; revertedAmount: number }` (centavos) — RF-2, RF-3, RF-12.
- 400: `{ message }` — `AnticipationInvoiceClosedError` (RF-5), `AnticipatedInstallmentPaidError` (RF-6).
- 404: `{ message }` — `PurchaseNotFoundError`, `NoAnticipatedInstallmentsError`.
- 500: `{ message: 'Erro ao desfazer antecipação' }`.

Web: `revertAnticipation({ purchaseMemberId: string }): Promise<{ message; installmentsReverted; revertedAmount }>`.

## Modelo de Dados

**Sem mudança de schema.** Usa colunas existentes: `installments.invoiceId`, `installments.originalInvoiceId`, `installments.anticipatedAt`, `installments.paidAt`, `purchase_members.anticipatedAt`, `purchase_members.anticipateFromInstallment`.

## Pontos de Integração

- `calculateInvoiceCompetence` (`api/src/utils`) — competência atual.
- Listagem `CardsRepository` (cards module) — após reversão, `pm.anticipatedAt = null` faz `anticipatableInstallments` voltar a ser calculado (RF-3) e as linhas deixam de contar em `anticipatedInstallmentsCount`.
- `ReconcileAnticipationsUseCase` — sem alteração; após reversão não há âncoras para a cota, então reconcile ignora.
- Auth: `authMiddleware` + filtro `cards.ownerUserId` em `findPurchaseMemberWithCard`.

## Análise de Impacto

- Arquivos API: `purchases.errors.ts`, `purchases.repository.interface.ts`, `purchases.repository.ts`, `routes.ts`, `index.ts`, novo use case + controller + spec. O mock `makeRepo` de `anticipate-purchase.use-case.spec.ts` precisa incluir os 2 métodos novos para continuar tipando.
- Arquivos web: listados acima. `PurchasesItem` ganha prop obrigatória → `purchases-list.tsx` é o único caller (verificar `member/components/purchases-by-card.tsx`, que usa outro componente).
- Risco: parcelas antecipadas cujo `originalInvoiceId` foi nulo (dados legados reconstruídos) — filtradas pelo `original_invoice_id IS NOT NULL`; nesse caso `pm.anticipatedAt` é zerado mesmo assim. Aceitável: reconstrução (`reconstruct-anticipations`) já preencheu origem.
- Risco: fatura original deletada → FK `invoice_id` aponta para fatura inexistente. Faturas só somem com o cartão (cascade), então não ocorre isoladamente.

## Estratégia de Testes

**API — `revert-anticipation.use-case.spec.ts`** (vitest, repo mockado, `vi.useFakeTimers`/`setSystemTime` para fixar competência):

1. pm inexistente → `PurchaseNotFoundError`.
2. sem parcelas antecipadas → `NoAnticipatedInstallmentsError`.
3. parcela antecipada paga → `AnticipatedInstallmentPaidError`; repo de reversão não chamado.
4. fatura da parcela anterior à competência atual → `AnticipationInvoiceClosedError`; reversão não chamada.
5. fatura = competência atual → chama `revertPurchaseMemberAnticipations(pmId)`, retorna `installmentsReverted` e `revertedAmount` somado.
6. cartão com `anticipationMode = 'none'` → ainda reverte.
7. virada de ano (competência jan/ano+1 vs fatura dez/ano) → bloqueia corretamente.

**Web — `lib/anticipation-revert.spec.ts`**: `getRevertSummary` com 1 e 2 membros, count nulo → 0.

Atomicidade (RF-8) garantida por `db.transaction`; não há teste de integração com banco no repo hoje — validação manual/QA.

## Observabilidade

- Controller: `log.error(err)` em erro inesperado (padrão do módulo); erros de domínio não logam como erro.
- Toasts no web para sucesso e motivo de falha.

## Comandos de Verificação

- API: `cd api && npx vitest run` e `npx tsc --noEmit` (api).
- Web typecheck: `cd web && npx tsc -b`.
- Web lint: `cd web && npx biome check src` (Biome; ignorar script `lint` eslint).
- Web testes: `cd web && npx vitest run`.
