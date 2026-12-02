# Task 1.0 — Schema e regras de domínio

## Objetivo
Criar as tabelas `fixed_expenses` e `fixed_expense_installments` e as funções puras de cronograma, com testes.

## Contexto
- PRD: RF-2, RF-3, RF-5, RF-6, RF-8, RF-12; critério de aceite (caso real).
- Techspec: § Modelo de Dados, § Desenho dos Componentes › Funções de domínio, § Estratégia de Testes.

## Dependências
Nenhuma.

## Subtarefas
- [x] **1.1** `api/src/db/schema/fixed-expenses.ts` + export em `schema/index.ts`.
- [x] **1.2** `modules/fixed-expenses/domain/schedule.ts` (`buildSchedule`, `propagateEstimate`, `summarize`).
- [x] **1.3** Testes `schedule.spec.ts`: 37 parcelas jan/26→jan/29; dia 31 em fevereiro (bissexto e não); estimado/confirmado; propagação não toca confirmadas/anteriores; resumo do caso real.
- [x] **1.4** `npx drizzle-kit push`.

## Critério de conclusão
- Tabelas criadas no banco; testes de domínio passando; `npx tsc --noEmit` OK na api.
