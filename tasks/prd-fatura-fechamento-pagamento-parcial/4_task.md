# Task 4.0 — API: pagamentos parciais e limite líquido

## Objetivo
Permitir registrar, editar e excluir pagamentos parciais na fatura aberta, refletindo no total líquido da fatura, no limite disponível e no status da fatura atual da lista de cartões.

## Contexto
- PRD: `RF-9`–`RF-16`, `RF-20`
- Techspec: `§ Desenho dos Componentes > Pagamentos`, `> Alterações em módulos existentes` (`findTotalAmountUsed`, `getTotalUnpaid`, `findAll`), `§ Interfaces e Contratos` (rotas `/invoice/payments`, `GET /api/cards`)

## Dependências
1.0, 3.0

## Subtarefas
- [x] **4.1** Use-cases `create-invoice-payment`, `update-invoice-payment`, `delete-invoice-payment` + rotas/controllers (fatura-alvo sempre a aberta; validações da techspec).
- [x] **4.2** `get-invoice` passa a retornar `payments`, `paymentsTotal`, `netTotal`; status "paga por pagamentos".
- [x] **4.3** Limite líquido: `cards.repository#findTotalAmountUsed` e `purchases.repository#getTotalUnpaid` descontam `findPaymentsTotalFromPeriod` com `max(0, …)`.
- [x] **4.4** `GET /api/cards`: `currentInvoice { status, closingDate, closedManually }` por cartão (DTO/route schema atualizados).
- [x] **4.5** Verificar `chat-snapshot` (IA): se expõe total/limite, usar valores líquidos.
- [x] **4.6** Testes — soma ≤ bruto (create e update excluindo o próprio); valor ≤ 0 e `paidAt` futuro rejeitados; fatura não aberta → 409 em create/update/delete; pagamento de outro usuário/cartão → 404; limite usado cai no valor pago; compra nova cabe no limite liberado; `currentInvoice` por cenário.

## Critério de conclusão
- Ex. do PRD: fatura R$ 4.200, pagamento R$ 1.200 → `netTotal` 300000 e limite usado reduzido em 120000.
- Testes e verificação da api OK.
