# Task 2.0 — Competência manual-aware nos fluxos existentes

## Objetivo
Fazer todo ponto que decide "em qual fatura cai a data X" respeitar fechamentos manuais, mantendo resultado idêntico quando não há fechamento manual.

## Contexto
- PRD: `RF-3`, `RF-5`; Restrições (sem regressão em antecipação/assinaturas)
- Techspec: `§ Desenho dos Componentes > Alterações em módulos existentes` (`cards.repository#mapPurchaseRows`, `purchases`, `jobs`), `§ Análise de Impacto`

## Dependências
1.0

## Subtarefas
- [x] **2.1** `purchases`: `IPurchasesRepository.findManualClosings(cardId)`; `resolveFirstInvoice` e `CreatePurchaseUseCase` usam `resolveInvoiceCompetence` (empréstimo continua pela data de cobrança).
- [x] **2.2** `anticipate-purchase`, `revert-anticipation` e `purchases.repository#relocateInstallmentsToCurrentInvoice` com âncora manual-aware.
- [x] **2.3** `cards.repository#mapPurchaseRows`: `targetBill` via resolvedor (carregar closings em `findPurchases`).
- [x] **2.4** `jobs/ensure-subscription-purchases.job.ts`: closings por cartão no cálculo de competência.
- [x] **2.5** Verificar `update-purchase` e `ai/infra/chat-snapshot.repository.ts`: se recalculam competência, migrar para o resolvedor.
- [x] **2.6** Testes — `create-purchase`: data dentro da janela manual → C+1; fora → inalterado; empréstimo não afetado. `anticipate-purchase`/`revert-anticipation`: âncora C+1 quando C foi fechada manualmente. Job: assinatura com `billingDay` dentro da janela manual é gerada uma única vez (sem perder nem duplicar o mês). Specs existentes continuam verdes (mocks atualizados com `findManualClosings`).

## Critério de conclusão
- Com `closed_at` preenchido em uma fatura de teste, compras novas na janela vão para a fatura seguinte.
- Sem fechamentos manuais, toda a suíte existente passa sem alteração de expectativa.
- Verificação da api OK (`techspec.md § Comandos de Verificação`).
