# Task 5.0 — API: projeção com pagamentos parciais

## Objetivo
Fazer a projeção de saldo refletir pagamentos parciais: fatura no vencimento pelo valor líquido e cada pagamento como saída na data em que foi feito.

## Contexto
- PRD: `RF-10`; Restrições (sem regressão)
- Techspec: `§ Desenho dos Componentes > Alterações em módulos existentes > income`, `§ Pontos de Integração > Projeção`

## Dependências
1.0 (tabela `invoice_payments`). Independente de 3.0/4.0 no código; teste ponta a ponta após 4.0.

## Subtarefas
- [x] **5.1** `income.repository.ts`: `CardBill.amount` líquido (bruto − pagamentos da fatura).
- [x] **5.2** Leitura dos pagamentos no intervalo da projeção → `CashEvent` `type: 'card'`, label `Pagamento antecipado — <cartão>`, `date = paidAt`.
- [x] **5.3** Integrar os eventos no cálculo de fluxo (`domain/cashflow.ts`) sem mudar a semântica dos demais eventos.
- [x] **5.4** Testes — `cashflow.spec.ts`/`use-cases.spec.ts`: fatura 4.200 com pagamento 1.200 em data X → saída 1.200 em X e 3.000 no vencimento; soma igual ao bruto; sem pagamentos, resultado idêntico ao atual.

## Critério de conclusão
- Projeção mostra o pagamento parcial na data correta e a fatura líquida no vencimento.
- Testes e verificação da api OK.
