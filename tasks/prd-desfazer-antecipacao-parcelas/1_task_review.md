# Review — Task 1.0 API: endpoint de desfazer antecipação

> Task: `tasks/prd-desfazer-antecipacao-parcelas/1_task.md`

## Veredito
**APROVADO COM OBSERVAÇÕES**

## Resumo
A task entrega `DELETE /api/purchases/:pmId/anticipate` com use case, controller, 3 erros de domínio, 2 métodos de repositório (reversão em `db.transaction`) e os 7 cenários de teste da techspec. A implementação segue fielmente a techspec (RF-2, RF-3, RF-5, RF-6, RF-8, RF-9, RF-10); restam só ajustes de formatação e casos de borda de dados legados.

## Verificação
- Typecheck (`npx tsc --noEmit`, api): OK (exit 0)
- Lint (`npx biome check`, arquivos da task): FALHOU só na formatação de `revert-anticipation.controller.ts` (ver Maiores). Os erros de formatação em `purchases.repository.ts` já existem no `HEAD` e ficam em código que esta task não alterou.
- Testes (`npx vitest run`, api): 33/34 passando. `src/modules/purchases`: 13/13 (2 arquivos), incluindo os 7 novos. A única falha (`get-invoice-payment-summary.use-case.spec.ts > sets isLate to null for current period`) já existia e não tem relação com esta task.

## Issues

### 🔴 Críticos
Nenhum.

### 🟠 Maiores
1. **Formatação Biome no controller.** `api/src/modules/purchases/http/controllers/revert-anticipation.controller.ts:18-25`: o `if (...) return` multilinha não segue o formatter. Correção: `npx biome check --write src/modules/purchases/http/controllers/revert-anticipation.controller.ts` (vira `if (err instanceof PurchaseNotFoundError || err instanceof NoAnticipatedInstallmentsError)` em uma linha, com o `return` na linha seguinte).

### 🟡 Menores
1. **`revertedAmount` pode divergir de `installmentsReverted`.** `revert-anticipation.use-case.ts:40-43`: o valor soma **todas** as linhas de `findAnticipatedInstallments`, mas a reversão filtra `original_invoice_id IS NOT NULL` (`purchases.repository.ts`, `revertPurchaseMemberAnticipations`). Com dados legados sem origem, a resposta (e o toast da task 2) informaria um valor maior que o devolvido. Sugestão: aplicar o mesmo filtro em `findAnticipatedInstallments` (`isNotNull(installments.originalInvoiceId)`), assim a contagem, o valor e as validações RF-5/RF-6 usam exatamente o conjunto que será revertido:
   ```ts
   .where(and(
     eq(installments.purchaseMemberId, pmId),
     isNotNull(installments.anticipatedAt),
     isNotNull(installments.originalInvoiceId),
   ))
   ```
   Com o filtro, a cota que só tem linhas legadas cai em `NoAnticipatedInstallmentsError` (404) em vez de responder 200 com `installmentsReverted: 0`. A techspec aceita o risco, então o ajuste é opcional.
2. **Validação fora da transação (TOCTOU).** As checagens RF-5/RF-6 rodam antes de `db.transaction`. Se uma parcela for paga entre a leitura e o UPDATE, a reversão passa. Num app single-user a janela é desprezível. Se quiser fechar: adicionar `isNull(installments.paidAt)` ao `WHERE` do UPDATE (defesa em profundidade) ou mover a leitura para dentro da transação.
3. **Teste do cenário 7 sem assert de "não chamou reversão".** `revert-anticipation.use-case.spec.ts`, primeira metade de `compares competence across year boundaries`: o repo usa o `vi.fn()` padrão e não verifica `revertPurchaseMemberAnticipations` não chamado, ao contrário dos cenários 3 e 4. Sugestão: injetar `revert` e `expect(revert).not.toHaveBeenCalled()`, para manter a consistência.
4. **Comentário no spec.** `revert-anticipation.use-case.spec.ts:44-45`: "competence is November 2026 (month 10)" está correto (mês 0-based), mas vale deixar explícito "(0-based)" para evitar leitura como outubro.

### 🟢 Positivos
- Reversão atômica em `db.transaction` (RF-8). O `SET invoice_id = original_invoice_id, original_invoice_id = NULL` no mesmo UPDATE fica correto em Postgres, porque o lado direito lê os valores antigos da linha.
- Autorização reaproveita `findPurchaseMemberWithCard(pmId, userId)`, filtrado por `cards.ownerUserId` (RF-10). Um pm de outro usuário recebe 404 e não vaza a existência do registro.
- A regra de "fatura fechada" por competência (`year * 12 + month`) usa o mesmo critério da antecipação e trata a virada de ano. Os testes fixam o relógio com `vi.setSystemTime`.
- A ordem das validações (pago antes de fechado) e a independência do `anticipationMode` seguem a techspec.
- O contrato HTTP (200/400/404/500), o schema Zod de params (`uuid`) e de resposta, e as mensagens dos erros em pt-BR batem com a techspec. O controller espelha o padrão de `AnticipatePurchaseController` e chama `log.error` só em erro inesperado.
- O tipo `AnticipatedInstallment` é exportado e reutilizado no spec. Não há `any`, e o código está todo em inglês.
- O mock `makeRepo` do spec de antecipação foi atualizado, e o typecheck continua verde.

## Próximo passo
Rodar `npx biome check --write` no controller novo. Os menores (principalmente o 1, alinhar o filtro de `originalInvoiceId`) são opcionais e não bloqueiam a task 2.
