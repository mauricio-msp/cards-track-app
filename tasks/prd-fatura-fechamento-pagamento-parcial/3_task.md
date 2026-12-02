# Task 3.0 — API: consultar, fechar e reabrir fatura

## Objetivo
Entregar o módulo `invoices` com os endpoints de leitura da fatura (status, datas, flags) e as ações de fechar e reabrir com realocação de parcelas.

## Contexto
- PRD: `RF-1`–`RF-8`, `RF-17`–`RF-21`
- Techspec: `§ Desenho dos Componentes > Use-cases` (algoritmos `close-invoice`/`reopen-invoice`), `§ Interfaces e Contratos` (`InvoiceDto`, rotas `/invoice`, `/close-preview`, `/close`, `/reopen`), `§ Observabilidade`

## Dependências
1.0, 2.0

## Subtarefas
- [x] **3.1** Estrutura do módulo `api/src/modules/invoices/` (domain/repositories interface, infra/invoices.repository.ts, http/dto, controllers, routes, index.ts) e registro em `app.ts`.
- [x] **3.2** `get-invoice`: período via query ou `resolveTargetPeriod`; bruto pela mesma regra de `findMonthTotalAmount`; status + `canClose`/`canReopen`/`canAddPayment` (pagamentos entram em 4.0 — por ora `payments: []`, `paymentsTotal: 0`).
- [x] **3.3** `get-close-preview`: fatura aberta C + contagem de compras afetadas.
- [x] **3.4** `close-invoice`: transação, realocação +1 só de parcelas não antecipadas de compras `kind = 'purchase'` na janela; `log.info` de auditoria.
- [x] **3.5** `reopen-invoice`: validações (manual, dentro da janela) e realocação −1; `closed_at = NULL`; `log.info`.
- [x] **3.6** Controllers mapeando erros de domínio → 400/404/409; ownership do cartão em toda operação.
- [x] **3.7** Testes — use-cases com repo mockado: close rejeita após fechamento previsto (RF-8); reopen rejeita sem `closed_at` e após fechamento previsto; janela repassada corretamente; flags de `get-invoice` por cenário. Realocação: compra à vista, parcelada 3x (todas +1), com parcela antecipada (fica), empréstimo (não move); **fechar → reabrir restaura exatamente** as faturas das parcelas. Incluir compra de assinatura com data futura dentro da janela (lançada pelo job antes do fechamento) — deve ser realocada. Sem setup de banco para testes, extrair seleção da janela/realocação para função pura e testá-la.

## Critério de conclusão
- Fechar a fatura atual pela API move as compras da janela para a próxima e `GET /invoice` retorna `status: 'closed'`, `closedManually: true`.
- Reabrir devolve o estado original.
- Testes e verificação da api OK.
