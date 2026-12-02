# Task 1.0 — Fundação de dados e domínio

## Objetivo
Criar a base persistente e as funções puras que todas as outras tarefas usam: coluna de fechamento manual, tabela de pagamentos parciais, resolvedor de competência manual-aware, cálculo de status e queries compartilhadas de fatura. Sem mudança de comportamento visível ainda.

## Contexto
- PRD: `RF-2`, `RF-3`, `RF-5`, `RF-17`, `RF-18`, `RF-21`
- Techspec: `§ Modelo de Dados`, `§ Desenho dos Componentes > API > Utilitários puros`, `> Queries compartilhadas`, `> Domínio (invoice-status)`

## Dependências
Nenhuma.

## Subtarefas
- [x] **1.1** Schema: `closedAt: date('closed_at')` em `api/src/db/schema/invoices.ts`; nova `api/src/db/schema/invoice-payments.ts` exportada em `schema/index.ts` (techspec § Modelo de Dados).
- [x] **1.2** Aplicar com `pnpm db:push` (dentro de `api/`), revisando o diff antes de confirmar — o working tree tem outras alterações de schema.
- [x] **1.3** `api/src/utils/invoice-dates.ts`: `naturalClosingDate`, `addMonths`, `toDateOnly`.
- [x] **1.4** `api/src/utils/resolve-invoice-competence.ts` + tipo `ManualClosing` (algoritmo na techspec).
- [x] **1.5** `api/src/modules/invoices/domain/invoice-status.ts` (`computeInvoiceStatus`) e `domain/errors/invoices.errors.ts`.
- [x] **1.6** `api/src/db/queries/invoices.ts`: `findManualClosings`, `getOrCreateInvoice`, `findPaymentsTotalFromPeriod` (aceitam `db` ou `tx`).
- [x] **1.7** Testes — `invoice-dates.spec.ts` (virada dez→jan, offset cruzando mês); `resolve-invoice-competence.spec.ts` (equivalência com `calculateInvoiceCompetence` sem closings em tabela de datas; data antes/no/depois de `closedAt`; closings encadeados C e C+1); `invoice-status.spec.ts` (aberta, fechada prevista, fechada manual, paga por vencimento, paga por pagamentos ≥ bruto, bruto 0 não vira paga antes do vencimento).

## Critério de conclusão
- Tabela e coluna existem no banco; dados existentes inalterados.
- Funções puras cobertas e passando.
- `npx vitest run`, `npx tsc --noEmit -p .` e `npx biome check` nos arquivos novos OK em `api/`.
