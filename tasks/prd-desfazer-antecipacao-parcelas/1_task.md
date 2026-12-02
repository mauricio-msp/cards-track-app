# Task 1.0 — API: endpoint de desfazer antecipação

## Objetivo
Expor `DELETE /api/purchases/:pmId/anticipate` que devolve todas as parcelas antecipadas da cota às faturas originais, bloqueando quando a fatura destino já fechou ou há parcela paga.

## Contexto
- Requisitos do PRD: `RF-2`, `RF-3`, `RF-5`, `RF-6`, `RF-7`, `RF-8`, `RF-9`, `RF-10`
- Techspec: `§ Desenho dos Componentes > API`, `§ Interfaces e Contratos`, `§ Estratégia de Testes`

## Dependências
Nenhuma.

## Subtarefas
- [x] **1.1** Erros de domínio `NoAnticipatedInstallmentsError`, `AnticipationInvoiceClosedError`, `AnticipatedInstallmentPaidError`.
- [x] **1.2** Repositório: `findAnticipatedInstallments` e `revertPurchaseMemberAnticipations` (transação) + interface.
- [x] **1.3** `RevertAnticipationUseCase` (regras RF-5/RF-6 por competência).
- [x] **1.4** `RevertAnticipationController`, rota `DELETE`, wiring em `purchases/index.ts`.
- [x] **1.5** Atualizar mock `makeRepo` do spec de antecipação com os métodos novos.
- [x] **1.6** Testes `revert-anticipation.use-case.spec.ts` — 7 cenários de `techspec.md § Estratégia de Testes`.

## Critério de conclusão
- Endpoint responde 200/400/404 conforme contrato.
- `npx vitest run` (api) verde; typecheck api OK.
