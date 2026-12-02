# Task 1.0 — Schema de renda + domínio da projeção

## Objetivo
Criar `income_settings`, `salaries`, `income_deductions`, `extra_incomes` e as funções puras da projeção.

## Contexto
- PRD: RF-1, RF-2, RF-7, RF-9, RF-10, RF-12, RF-13; critério de aceite.
- Techspec: § Modelo de Dados, § Domínio.

## Dependências
Nenhuma.

## Subtarefas
- [x] **1.1** `api/src/db/schema/income.ts` + export.
- [x] **1.2** `modules/income/domain/projection.ts`.
- [x] **1.3** Testes `projection.spec.ts` (meses cruzando ano, vigência, descontos, extras, cenários, acumulado, estimado, caso real).
- [x] **1.4** `npx drizzle-kit push`.

## Critério de conclusão
Tabelas no banco; testes verdes; `tsc --noEmit` OK.
