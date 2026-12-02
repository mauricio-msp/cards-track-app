# Tarefas — Fechamento manual, pagamento parcial e status da fatura

> Base: `tasks/prd-fatura-fechamento-pagamento-parcial/prd.md` + `tasks/prd-fatura-fechamento-pagamento-parcial/techspec.md`.
> Cada tarefa tem seu arquivo `[N]_task.md` com detalhe e testes.

## Ordem de execução

- [x] **1.0** Fundação de dados e domínio — schema (`closed_at`, `invoice_payments`), utils puros, `computeInvoiceStatus`, queries compartilhadas → `1_task.md`
- [x] **2.0** Competência manual-aware nos fluxos existentes — compras, antecipação, listagem e job usam `resolveInvoiceCompetence` → `2_task.md`
- [x] **3.0** API: consultar, fechar e reabrir fatura — módulo `invoices` com GET invoice, close-preview, close, reopen → `3_task.md`
- [x] **4.0** API: pagamentos parciais e limite líquido — CRUD de pagamentos, limite descontado, `currentInvoice` em `GET /api/cards` → `4_task.md`
- [x] **5.0** API: projeção com pagamentos parciais — bill líquido + eventos de saída na data do pagamento → `5_task.md`
- [x] **6.0** Web: status e fechamento visíveis — testing-library, api/hooks de fatura, badge e info de fechamento no detalhe e na sidebar → `6_task.md`
- [x] **7.0** Web: fechar e reabrir fatura — diálogos com preview e confirmação → `7_task.md`
- [x] **8.0** Web: pagamento parcial — total líquido, form, lista, editar/excluir no card "Total da Fatura" → `8_task.md`

## Notas de sequência

- **1.0 é pré-requisito de tudo.** Inclui o `pnpm db:push` — revisar o diff do push (há outras mudanças de schema não commitadas no working tree).
- **2.0 antes de 3.0**: fechar fatura só é correto se toda alocação de compra nova já respeitar `closed_at`.
- **3.0 antes de 4.0**: `GET /invoice` (3.0) é estendido em 4.0 com `payments`/`netTotal`.
- **5.0** depende só de 1.0 no código — pode ser paralelizada com 3.0/4.0 (teste ponta a ponta após 4.0).
- **6.0** depende de 3.0 (contrato `/invoice`) e 4.0 (`currentInvoice`). **7.0** depende de 6.0 + 3.0. **8.0** depende de 6.0 + 4.0. 7.0 e 8.0 podem ser paralelizadas.
- Ponto de atenção maior: job de assinaturas (2.0) — cobrir com teste dedicado.
- **Pendência fora desta feature:** o `drizzle-kit push` ainda mostra `DROP COLUMN income_settings.income_pays_next_month` e `extra_incomes.pays_next_month` (com dados), vindos de outro trabalho não commitado. O schema desta feature (1.0) foi aplicado isoladamente com o SQL aditivo gerado pelo drizzle-kit.
- **Pendência fora desta feature (review 2.0):** compra recorrente com vários membros cria uma assinatura por membro, mas a compra inicial guarda só o `subscriptionId` do primeiro → o job relança no mesmo mês a cobrança dos membros 2..N. Causa raiz é de modelo de dados (vínculo assinatura↔membro na compra); hoje sem impacto (nenhuma assinatura ativa). Decidir: 1 compra por membro com seu `subscriptionId`, ou recusar recorrência com >1 membro.
