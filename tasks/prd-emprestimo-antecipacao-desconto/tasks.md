# Tarefas — Empréstimo no Cartão com Antecipação com Desconto

> Base: `tasks/prd-emprestimo-antecipacao-desconto/prd.md` + `tasks/prd-emprestimo-antecipacao-desconto/techspec.md`.
> Cada tarefa tem seu arquivo `[N]_task.md` com detalhe e testes.

## Ordem de execução

- [x] **1.0** API: schema + empréstimo no cadastro — `kind`/`original_amount` no banco, `POST /api/purchases` aceita empréstimo sem consumir limite, `kind` na listagem → `1_task.md`
- [x] **2.0** API: antecipação com valor pago — `paidAmount` rateado nas parcelas, `original_amount` preservado, desconto no response → `2_task.md`
- [x] **3.0** API: desfazer e reconcile com desconto — revert restaura valores, reconcile pula cotas com desconto, `anticipationDiscount` na listagem → `3_task.md`
- [x] **4.0** Web: empréstimo no formulário + badge — toggle Empréstimo, payload prestação × N, badge na lista → `4_task.md`
- [x] **5.0** Web: diálogo de antecipação com valor pago — `AnticipateDialog` com desconto em tempo real e exibição do desconto → `5_task.md`
- [x] **6.0** Cadastro do empréstimo Nubank + verificação ponta a ponta (RF-18) → `6_task.md`

## Notas de sequência

- 1.0 é pré-requisito de todas (schema). Rodar `pnpm db:push` em 1.0.
- 2.0 → 3.0 (o revert depende do `original_amount` gravado em 2.0).
- 4.0 depende só de 1.0 e pode correr em paralelo a 2.0/3.0.
- 5.0 depende de 2.0 (contrato `paidAmount`) e de 3.0 (`anticipationDiscount`).
- 6.0 por último, com api + web rodando.
