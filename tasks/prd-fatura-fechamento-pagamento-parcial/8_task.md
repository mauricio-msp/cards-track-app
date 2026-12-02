# Task 8.0 — Web: pagamento parcial

## Objetivo
Permitir registrar, ver, editar e excluir pagamentos parciais da fatura aberta, mostrando o total líquido a pagar no card "Total da Fatura".

## Contexto
- PRD: `RF-9`–`RF-16`; `§ Experiência do Usuário` (pagamento parcial, acessibilidade)
- Techspec: `§ Desenho dos Componentes > Web` (`invoice-payment-dialog`, `invoice-payments-list`, alteração em `total-amount.tsx`), `§ Interfaces e Contratos` (rotas `/invoice/payments`)

## Dependências
4.0, 6.0

## Subtarefas
- [x] **8.1** `api/create-invoice-payment.ts`, `update-invoice-payment.ts`, `delete-invoice-payment.ts` + hooks de mutation (invalidam `['cards']` e a projeção — `incomeKeys.projection` = `['projection']` em `features/projection/hooks/use-income.ts`; toasts).
- [x] **8.2** `invoice-payment-dialog.tsx` (react-hook-form + Zod, `CurrencyInput`, `DatePicker` default hoje; criar e editar; validação valor > 0 e ≤ restante).
- [x] **8.3** `invoice-payments-list.tsx` com editar/excluir (`DropdownMenu` + `AlertDialog`); somente leitura quando `canAddPayment = false`; estado vazio.
- [x] **8.4** `total-amount.tsx`: bruto, "Pago antecipado", **A pagar** em destaque, botão "Pagar parte da fatura" e lista; `HiddenValue` respeitado.
- [x] **8.5** Testes — dialog: validação (0, acima do restante) e submit com valores em centavos; lista: ações ocultas em modo somente leitura.

## Critério de conclusão
- Ex. do PRD na UI: fatura R$ 4.200, pagar R$ 1.200 → "A pagar R$ 3.000" e limite utilizado do detalhe reduzido.
- Verificação do web OK.
