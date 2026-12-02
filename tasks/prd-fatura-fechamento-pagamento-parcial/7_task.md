# Task 7.0 — Web: fechar e reabrir fatura

## Objetivo
Permitir ao usuário fechar manualmente a fatura atual e reabrir uma fatura fechada manualmente, com confirmação que mostra o efeito.

## Contexto
- PRD: `RF-1`, `RF-6`, `RF-7`, `RF-8`; `§ Experiência do Usuário` (fluxos fechar/reabrir)
- Techspec: `§ Desenho dos Componentes > Web` (`close-invoice-dialog`, `reopen-invoice-dialog`, hooks de mutation, invalidação `['cards']`), `§ Interfaces e Contratos`

## Dependências
3.0, 6.0

## Subtarefas
- [x] **7.1** `api/get-close-preview.ts`, `close-invoice.ts`, `reopen-invoice.ts` + hooks (`use-close-preview` só com diálogo aberto; mutations invalidando `['cards']` e a projeção (`incomeKeys.projection` = `['projection']`); toast de sucesso/erro).
- [x] **7.2** `close-invoice-dialog.tsx` e `reopen-invoice-dialog.tsx` (`AlertDialog`, trigger via `children`, preview com data efetiva e nº de compras, estados loading/erro).
- [x] **7.3** Ação "Fechar fatura" / "Reabrir" visível conforme `canClose`/`canReopen` — implementada ao lado do badge de status (`InvoiceStatusSummary`), não em `DropdownMenu` no header (ver techspec); wrappers shadcn instalados ainda são Radix (`asChild`), dívida técnica registrada.
- [x] **7.4** Testes — diálogo de fechar renderiza preview e chama a mutation ao confirmar; ação some quando `canClose = false`.

## Critério de conclusão
- Fechar pela UI muda o badge para "Fechada · manual" e as compras da janela aparecem na fatura seguinte; reabrir reverte.
- Verificação do web OK.

## Notas do review da 6.0
- Mutations invalidam `invoiceKeys.all(cardId)` (já sob `['cards', cardId]`) **e** `['credit-cards']` (lista/sidebar).
- Exibir "Fechar fatura" pela flag `canClose`, não pelo status. `canClose` só é `true` no período da fatura aberta: se o filtro estiver na fatura fechada aguardando vencimento, oferecer navegar para a aberta.
- Possível melhoria: `details.tsx` faz `useSuspenseQuery` em série (card, total usado) — avaliar `useSuspenseQueries`.
