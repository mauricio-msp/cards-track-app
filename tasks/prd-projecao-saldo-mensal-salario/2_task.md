# Task 2.0 — Módulo API income

## Objetivo
Endpoints da Techspec (renda, descontos, extras, settings, projeção) com posse por usuário.

## Contexto
- PRD: RF-1..RF-13.
- Techspec: § API, § Interfaces e Contratos.

## Dependências
1.0

## Subtarefas
- [x] **2.1** DTOs, erros, interface do repositório.
- [x] **2.2** Repositório (CRUD + consultas agregadas da projeção com os mesmos filtros da aba do membro).
- [x] **2.3** Use cases, controllers, rotas, registro no `app.ts`.
- [x] **2.4** Testes de use cases (meu membro, posse, período) e `routes.spec.ts`.
- [x] **2.5** Smoke real no banco.

## Critério de conclusão
`vitest`, `tsc --noEmit` e Biome OK na api.
