# Task 6.0 — Cadastro do empréstimo Nubank + verificação ponta a ponta

## Objetivo
Cadastrar o empréstimo real pela UI e validar o fluxo completo: cadastro, faturas, total do membro, antecipação com desconto e desfazer.

## Contexto
- PRD: `RF-18`, `§ Objetivos`
- Techspec: `§ Análise de Impacto` (RF-18 é operação de dados), `§ Comandos de Verificação`

## Dependências
1.0–5.0

## Alvo confirmado (2026-11-25)
- Usuário: **Maurício Porfírio** (há outro usuário "Maurício de Souza Porfírio" com outro Nubank — **não** usar).
- Cartão: `nubank` `019c3396-27c1-70ff-8c26-b72683bb43ca` (dueDay 2, closingOffsetDays 7, anticipationMode `tail`).
- Membro: **Maurício Porfírio** (Titular) `019c28dd-b6b6-74ac-8b33-93b525aa9099`.
- Competência esperada: 1ª prestação 21/12/2026 → fatura com vencimento 02/01/2027 (fechamento 26/12); última → fatura de 10/2027.

## Subtarefas
- [x] **6.1** Rodar `pnpm dev`; logar como o usuário do alvo acima.
- [x] **6.2** Cadastrar pela UI: "Empréstimo pessoal Nubank", 10 × R$ 572,43, 1ª prestação em 21/12/2026, membro Titular.
- [x] **6.3** Verificar: 10 prestações em meses consecutivos a partir da competência de 21/12/2026; total do membro +R$ 5.724,30; limite usado inalterado; badge visível.
- [x] **6.4** Verificar num lançamento de teste (não no empréstimo real, ou desfazendo em seguida): antecipar com valor pago → desconto exibido → desfazer restaura os valores.
- [x] **6.5** Rodar a suíte completa (`techspec.md § Comandos de Verificação`).

## Critério de conclusão
- Empréstimo Nubank cadastrado e conferido nas faturas, sem nenhuma antecipação de teste remanescente.
- Todos os checks verdes.

## Resultado (2026-11-27)

Ambiente: Postgres local (`cardtrack_db`, Docker) estava parado e foi reiniciado; `pnpm dev` com o código da feature; login do usuário Maurício Porfírio via Google no navegador do Playwright.

**6.2 Cadastro pela UI** — formulário em modo empréstimo: parcelado forçado, recorrência desabilitada, "Data da 1ª prestação", "Total do empréstimo R$ 5.724,30 = 10 × R$ 572,43", sem "Detalhar parcelas". `POST /api/purchases` → log `purchase created { kind: "loan" }`.
- Purchase `01a21d01-aeda-70cb-a982-49376eacf094` · "Empréstimo pessoal Nubank" · categoria Emprestimos · `kind = loan` · `purchaseDate = 2026-12-21` · 10x.
- purchase_member `01a21d01-aede-7efe-a5c8-909ca4f12cd1` · Titular · amount 572.430 · installment 57.243.

**6.3 Verificação**
- Parcelas 1..10 de R$ 572,43 nas faturas 2027-01 … 2027-10 (vencimento dia 2) ✅
- Limite usado do cartão: R$ 33.661,46 → R$ 33.661,46 (inalterado) ✅
- Titular em aberto no nubank: R$ 21.444,88 → R$ 27.169,18 (+R$ 5.724,30) ✅
- Lista (fatura jan/2027): badge "Empréstimo", "1/10x", R$ 572,43, "Total: R$ 5.724,30" ✅ — `evidence/6-emprestimo-jan-2027.png`

**6.4 Antecipação com desconto + desfazer** (no próprio empréstimo, revertido em seguida)
- Diálogo: "Valor cheio R$ 1.717,29"; digitando "1.600,00" sem erro intermediário; "Desconto de R$ 117,29" ✅ — `evidence/6-dialogo-antecipacao-desconto.png`
- Toast "3 parcela(s) antecipada(s) por R$ 1.600,00 · desconto de R$ 117,29." ✅; item "Parcial · 3x antecipadas · Antecipado com desconto de R$ 117,29" ✅
- Banco (modo `tail`): parcelas 8–10 → 2027-01 com 53.333 / 53.333 / 53.334 (= 160.000), `original_amount = 57.243`; `purchase_members.amount = 560.701` (= 572.430 − 11.729) ✅
- Desfazer: confirmação "3x · R$ 1.717,29"; toast "Antecipação desfeita: 3 parcela(s) · R$ 1.717,29 …" ✅; banco restaurado 100% (10 × 57.243 nos meses originais, `original_amount`/`anticipated_at` nulos, pm.amount 572.430) ✅
- Estado final: empréstimo sem antecipação; nenhum lançamento de teste criado.

**6.5 Suíte**
- api: `tsc` limpo; vitest 60/61 (falha pré-existente dependente de data em `get-invoice-payment-summary`).
- web: vitest 22/22; `tsc -b` só com erros pré-existentes (update-purchase-form, use-update-purchase-form, subscriptions-card).

**Observações para o QA**
- Após antecipar, o item mostra "3x consolidadas · 9 restante(s)" — a contagem de restantes vem da semântica de exibição existente (`computeElapsedInstallments`), anterior a esta feature; avaliar no `execute-qa`.
- O diálogo "Adicionar despesa" permanece aberto (formulário limpo) após salvar — comportamento anterior à feature.
- Escape dentro do combobox de membros fecha o diálogo inteiro e descarta o formulário (comportamento do Dialog legado).

**Complemento pós-review (6_task_review.md)**
- Biome: os 12 arquivos tocados pela feature passam limpos; `biome check src` no web inteiro tem 122 erros pré-existentes (CRLF/format em arquivos fora da feature). Critério "checks verdes" = sem regressão em relação à baseline.
- Competência × vencimento: a UI exibe a 1ª prestação em "Competência: Dezembro/2026", que no banco é a fatura `year=2027, month=0` com vencimento 02/01/2027 — mesma fatura, nomenclaturas diferentes.
- O "9 restante(s)" após antecipar é bug pré-existente (commit `92e1fc6`), registrado no `bugs.md` do QA.
