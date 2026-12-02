# Task 3.0 — Web: lista e cadastro

## Objetivo
Tela `/fixed-expenses` listando despesas com resumo e dialog de cadastro, acessível pelo menu lateral.

## Contexto
- PRD: RF-1, RF-12, RF-13; § Experiência do Usuário.
- Techspec: § Desenho dos Componentes › Web, § Skills Aplicáveis.

## Dependências
2.0

## Subtarefas
- [x] **3.1** `features/fixed-expenses/api/*` (zod parse das respostas) e `hooks/*`.
- [x] **3.2** `lib/schedule-preview.ts` (data da última parcela).
- [x] **3.3** `fixed-expenses-page`, `fixed-expense-summary-card`, `create-fixed-expense-dialog`; rota `_app/fixed-expenses/index.tsx`; item no `app-sidebar`.
- [x] **3.4** Estados loading/erro/vazio; `HiddenValue` nos valores.
- [x] **3.5** Testes: `schedule-preview` (se vitest disponível no web).

## Critério de conclusão
- Cadastro cria despesa e ela aparece na lista; `npx tsc -b` e `npx biome check src` OK.
