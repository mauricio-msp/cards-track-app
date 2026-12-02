# Bugs — Empréstimo no Cartão com Antecipação com Desconto

> Origem: QA E2E (`execute-qa`) em 2026-11-27 — Playwright MCP, usuário Maurício Porfírio, cartão nubank `019c3396…`.
> Evidências em `tasks/prd-emprestimo-antecipacao-desconto/evidence/`.
> Coluna **Origem**: `feature` = introduzido/afetado por esta feature; `pré-existente` = comportamento anterior.
> Bugfix (`execute-bugfix`) em 2026-11-27 — decisão do usuário: corrigir todos (BUG-01 a BUG-06).

## BUG-01 — Foco não vai para o diálogo de antecipação ao reabrir; menu de ações fica aberto por trás

- **Severidade:** Média
- **Origem:** feature (interação do novo `AnticipateDialog` com padrão pré-existente do menu)
- **Componente:** `purchase-actions-items.tsx`, `purchases-item.tsx`, `anticipate-dialog.tsx`, `components/action-alert-dialog.tsx`
- **Passos:** abrir "Ações da despesa" → "Antecipar parcelas" → "1x"; fechar; reabrir.
- **Esperado:** foco no campo "Valor pago (opcional)"; ao fechar, foco de volta em "Ações da despesa" (WCAG 2.4.3).
- **Obtido:** `activeElement` = menu "Ações da despesa", que continuava aberto atrás do diálogo.
- **Status:** Corrigido.
- **Correção aplicada:** causa raiz = itens do menu chamavam `event.preventDefault()` no `onSelect` (menu nunca fechava) e, sem isso, o diálogo montava enquanto o `FocusScope` modal do menu ainda prendia o foco. Agora os itens deixam o menu fechar; a abertura do diálogo é adiada para o `onCloseAutoFocus` do menu (Dropdown e Context Menu), que também cancela o retorno de foco ao gatilho. `AnticipateDialog` e `ActionAlertDialog` ganharam `returnFocusRef` para devolver o foco ao botão "Ações da despesa" ao fechar.
- **Testes de regressão:** E2E (Playwright MCP) — foco no input ao abrir e ao reabrir (dropdown e clique direito), menu fechado, foco volta ao botão após Esc e após "Desfazer"; diálogo de Excluir abre com foco em "Cancelar". Sem teste unitário: o web não tem `@testing-library/react`/jsdom.

## BUG-02 — Mensagem crua do Zod ao enviar `paidAmount` ≤ 0 para a API

- **Severidade:** Baixa
- **Origem:** feature
- **Componente:** `api/src/modules/purchases/http/dto/purchases.dto.ts`, `api/src/modules/purchases/http/routes.ts`
- **Passos:** `PATCH /api/purchases/:pmId/anticipate` com `{ anticipateCount: 2, paidAmount: -5 }`.
- **Esperado:** 400 com mensagem PT-BR clara.
- **Obtido:** 400 `"body/paidAmount Too small: expected number to be >0"`.
- **Status:** Corrigido.
- **Correção aplicada:** mensagens PT-BR no `anticipatePurchaseDto` (`anticipateCount` e `paidAmount`) + `schemaErrorFormatter` na rota de antecipação que devolve a mensagem do DTO sem o prefixo `body/<campo>` (escopo local, sem alterar o formatter global).
- **Testes de regressão:** `api/src/modules/purchases/http/routes.spec.ts` (inject Fastify: `paidAmount` negativo, não inteiro, `anticipateCount` 0); E2E via fetch autenticado → `400 "Valor pago deve ser maior que zero"`.

## BUG-03 — No mobile, a descrição do lançamento fica truncada ao lado dos badges

- **Severidade:** Baixa
- **Origem:** feature (badge "Empréstimo" soma a "Nova")
- **Componente:** `web/src/features/credit-card/components/purchases/purchases-item.tsx`
- **Passos:** viewport 390×844, fatura jan/2027, "Empréstimo pessoal Nubank".
- **Esperado:** descrição legível.
- **Obtido:** título "Em…".
- **Status:** Corrigido.
- **Correção aplicada:** linha do título com `flex-wrap` no mobile (`sm:flex-nowrap` no desktop) e `max-w-full` no título — os badges quebram para a linha de baixo; o título só trunca se for maior que a largura toda.
- **Testes de regressão:** E2E visual 390×844 — `evidence/bugfix-03-mobile-titulo.png` (antes: `evidence/qa-mobile-item-emprestimo.png`).

## BUG-04 — Contagem "N restante(s)" errada após antecipar para a fatura atual

- **Severidade:** Baixa
- **Origem:** pré-existente (fórmula do commit `92e1fc6`)
- **Componente:** `api/src/utils/installment-progress.ts`, `api/src/modules/cards/infra/cards.repository.ts`, `api/src/modules/members/infra/members.repository.ts`, `web/.../purchases-item.tsx`
- **Passos:** antecipar 3x (modo `tail`) o empréstimo 10x na fatura jan/2027.
- **Esperado:** "3x consolidadas · 6 restante(s)".
- **Obtido:** "3x consolidadas · 9 restante(s)".
- **Status:** Corrigido.
- **Correção aplicada:** novo `computeRemainingInstallments` desconta também as parcelas antecipadas que estão na própria fatura vista (sem dupla contagem quando a fatura só tem antecipadas); usado nos repositórios de cartões e de membros. `elapsedInstallments` ("3 de 10") inalterado. No web, `isComplete` passou a ser `remaining === 0 && !isAnticipated` — senão uma antecipação total esconderia o menu e impediria "Desfazer antecipação".
- **Testes de regressão:** `api/src/utils/installment-progress.spec.ts` (5 casos de `computeRemainingInstallments`, incluindo o cenário do bug); E2E — `evidence/bugfix-04-restantes.png` ("6 restante(s)"), antecipação desfeita em seguida.

## BUG-05 — Esc dentro do combobox de membros fecha o diálogo "Adicionar despesa" e descarta o formulário

- **Severidade:** Baixa
- **Origem:** pré-existente (Dialog Radix + Combobox Base UI)
- **Componente:** `web/src/features/credit-card/components/forms/create-purchase-form.tsx`
- **Passos:** abrir "Adicionar despesa", preencher, abrir "Selecionar membros", Esc.
- **Esperado:** Esc fecha só a lista.
- **Obtido:** diálogo inteiro fechava e o formulário era resetado.
- **Status:** Corrigido.
- **Correção aplicada:** `onEscapeKeyDown` do `DialogContent` ignora o Esc quando o alvo é um controle com popup aberto (`aria-expanded="true"`); o combobox fecha sua lista normalmente.
- **Testes de regressão:** E2E — Esc com lista aberta: lista fecha (`aria-expanded="false"`), diálogo permanece e a descrição digitada é preservada (verificado 2x, com e sem membro selecionado).

## BUG-06 — Diálogo "Adicionar despesa" permanece aberto após salvar

- **Severidade:** Baixa
- **Origem:** pré-existente
- **Componente:** `create-purchase-form.tsx`, `use-create-purchase-form.ts`, `hooks/purchases/use-create-purchase.ts`
- **Esperado:** diálogo fecha com feedback de sucesso.
- **Obtido:** formulário limpo, diálogo aberto, sem toast; erros (ex.: "Limite insuficiente") só no `console.error`.
- **Status:** Corrigido.
- **Correção aplicada:** diálogo controlado; `useCreatePurchaseForm({ onSuccess })` fecha após salvar e mostra toast ("Despesa adicionada." / "Empréstimo adicionado."). Em erro, o form fica intacto e a mutation exibe a mensagem do servidor em toast.
- **Testes de regressão:** E2E — lançamento "TESTE QA (apagar)" R$ 0,01: toast exibido, diálogo fechado, foco no botão "Adicionar despesa" (`evidence/bugfix-06-dialogo-fecha.png`); lançamento excluído em seguida.

## BUG-07 — Compra à vista (1x) na própria fatura não tem ações (não dá para excluir pela UI)

- **Severidade:** Baixa
- **Origem:** pré-existente (descoberto durante o bugfix)
- **Componente:** `web/src/features/credit-card/components/purchases/purchases-item.tsx` (`isComplete` esconde o menu e desabilita o clique direito)
- **Passos:** cadastrar compra 1x com data de hoje; abrir a fatura atual.
- **Esperado:** "Ações da despesa" disponível (ao menos Excluir).
- **Obtido:** sem botão de ações e sem menu de contexto — `remainingInstallments = 0` marca a compra como concluída.
- **Status:** Aberto — não estava no escopo do bugfix aprovado; decidir em outra rodada (provável: esconder só "Antecipar" quando concluída, manter Editar/Excluir).

## Extra — teste dependente de data (`get-invoice-payment-summary.use-case.spec.ts`)

- **Status:** Corrigido (para a suíte ficar 100% verde, exigência do bugfix).
- **Correção aplicada:** `vi.useFakeTimers()` + `vi.setSystemTime(2026-05-28)` no `describe` — a data que os asserts já assumiam.

## BUG-08 — Excluir uma compra deixa as parcelas órfãs no banco

- **Severidade:** Baixa (não afeta totais: todas as consultas fazem `JOIN purchase_members`)
- **Origem:** pré-existente (descoberto em 2026-11-27)
- **Componente:** `api/src/db/schema/installments.ts` (`purchase_member_id` sem FK), `PurchasesRepository.deletePurchase`
- **Obtido:** `DELETE purchases` apaga `purchase_members` em cascade, mas as `installments` ficam sem dono. Hoje: 110 parcelas órfãs (R$ 18.954,66), incluindo as 10 do empréstimo excluído pelo usuário e a de R$ 0,01 do teste do QA.
- **Status:** Aberto — correção sugerida: FK `installments.purchase_member_id → purchase_members.id ON DELETE CASCADE` (via `drizzle-kit push`, após limpar as órfãs). Limpeza das órfãs exige confirmação do usuário.

## Ajuste de regra pós-QA (2026-11-27) — 1ª prestação do empréstimo

- **Pedido do usuário:** prestações cobradas todo dia 21 devem contar no mês da cobrança (21/12/2026 → Dezembro/2026), não pela competência do cartão (que levava para Janeiro/2027).
- **Correção:** `resolveFirstInvoice` em `create-purchase.use-case.ts` (empréstimo usa mês/ano da data); PRD RF-4 e techspec atualizados; teste em `create-purchase.use-case.spec.ts` (empréstimo → Dez/2026; compra na mesma data → Jan/2027).
- **Dados:** empréstimo `01a21d01-aeda-…` migrado para Dez/2026–Set/2027 (transação; `purchases.invoice_id` → fatura de Dez/2026).
