# Task 6.0 — Web: status e fechamento visíveis

## Objetivo
Exibir o status da fatura (Aberta/Fechada/Paga) e a informação de fechamento no detalhe do cartão e na sidebar, preparando a camada de dados de fatura no web.

## Contexto
- PRD: `RF-17`, `RF-19`, `RF-20`, `RF-21`; `§ Experiência do Usuário` (acessibilidade)
- Techspec: `§ Desenho dos Componentes > Web` (api/, hooks/invoice, `invoice-status-badge`, `invoice-closing-info`, alterações em `details.tsx` e `cards-nav.tsx`), `§ Skills Aplicáveis`

## Dependências
3.0, 4.0

## Subtarefas
- [x] **6.1** Introduzir `@testing-library/react` (+ `jsdom`/`@testing-library/jest-dom` se necessário) via `pnpm --filter web add -D`, com config de vitest do web.
- [x] **6.2** `api/get-invoice.ts` (Zod) + `hooks/invoice/use-invoice.ts`; `get-cards.ts` com `currentInvoice`.
- [x] **6.3** `lib/format-closing-info.ts` (função pura) + `components/invoice/invoice-status-badge.tsx` (ícone + texto) + `invoice-closing-info.tsx`.
- [x] **6.4** `details.tsx`: footer com badge + info de fechamento da fatura do filtro (substitui "Fecha N dias antes"); loading/erro via Suspense/ErrorBoundary existentes.
- [x] **6.5** `cards-nav.tsx`: badge compacto por cartão com texto `sr-only`.
- [x] **6.6** Testes — `format-closing-info.spec.ts` ("Fecha em X dias", "Fecha hoje", "Fechou em DD/MM · manual"); `invoice-status-badge.spec.tsx` (texto acessível por status).

## Critério de conclusão
- Detalhe e sidebar mostram o status correto para cartões em cada estado.
- `npx tsc -b`, `npx biome check src`, `npx vitest run` OK em `web/`.
