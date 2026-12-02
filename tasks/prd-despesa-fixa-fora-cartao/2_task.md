# Task 2.0 — Módulo API fixed-expenses

## Objetivo
Expor os endpoints da Techspec com validação, posse por usuário e erros PT-BR.

## Contexto
- PRD: RF-1..RF-18.
- Techspec: § Desenho dos Componentes › API, § Interfaces e Contratos, § Observabilidade.

## Dependências
1.0

## Subtarefas
- [x] **2.1** Erros de domínio, interface do repositório, DTOs zod.
- [x] **2.2** Repositório Drizzle (transação na atualização de parcela + propagação).
- [x] **2.3** Use cases (create, list, get, update, delete, update-installment, pay-overdue, member-fixed-expenses).
- [x] **2.4** Controllers, `routes.ts`, `index.ts`, registro em `app.ts`.
- [x] **2.5** Testes: use cases com repo mockado (membro de outro usuário, posse, propagação, paid=false, mês padrão) + `routes.spec.ts` (validação de body).

## Critério de conclusão
- `npx vitest run` e `npx tsc --noEmit` OK na api.
