# Review — Task 3.0 API: desfazer e reconcile com desconto

> Task: `tasks/prd-emprestimo-antecipacao-desconto/3_task.md`

## Veredito
**APROVADO COM OBSERVAÇÕES**

## Resumo
Desfazer uma antecipação com desconto agora devolve cada parcela à fatura de origem com o valor cheio (`amount = COALESCE(original_amount, amount)`), limpa `original_amount` e soma o desconto de volta em `purchase_members.amount`, tudo na mesma transação. `revertedAmount` passou a refletir o valor cheio. O reconcile pula cotas com desconto. A listagem expõe `anticipationDiscount`. A restauração é simétrica ao decremento da Task 2. O único ponto relevante é uma condição de corrida: duas reversões concorrentes da mesma cota devolvem o desconto ao membro duas vezes (Maior 1). O desvio da subtarefa 3.3 é aceitável.

Escopo revisado: apenas os trechos da Task 3.0 listados pelo executor. O working tree também tem mudanças de outras tasks/features (`kind`, `anticipatedEarlierCount`/`computeElapsedInstallments`, filtro de empréstimo em `findTotalAmountUsed`), que ficaram fora desta review.

## Verificação
- Typecheck (`npx tsc --noEmit -p .` em `api/`): OK, sem erros.
- Lint (`npx biome check` nos arquivos da task): `installment-discount.ts` e o `.spec.ts` passam. Os demais acusam erro de formato. Reformatando cópias LF dos arquivos, as diferenças restantes ficam todas em trechos que não são desta task (linhas longas antigas em `create`/`update`, por exemplo). As linhas adicionadas pela task estão formatadas. Os avisos `suppressions/unused` em `cards.repository.ts:303-352` vêm da mudança de `elapsedInstallments`, também fora do escopo.
- Testes (`npx vitest run` em `api/`): 60/61. Os novos casos de `revert-anticipation.use-case.spec.ts` (valor cheio com `originalAmount`), `reconcile-anticipations.use-case.spec.ts` (cota com desconto ignorada) e `installment-discount.spec.ts` (4) passam. A única falha já existia e não tem relação com a task: `get-invoice-payment-summary.use-case.spec.ts > sets isLate to null for current period`, que depende da data atual.

### Simetria com o decremento da Task 2
- **Antecipar** (`purchases.repository.ts:322-345`): `original_amount = COALESCE(original_amount, amount)`, `amount = pago` e `purchase_members.amount -= Σ(amount antes − pago)`. Se a mesma linha for antecipada com desconto duas vezes, os decrementos somam `original − amount final`.
- **Desfazer** (`purchases.repository.ts:378-421`): incrementa `purchase_members.amount` em `Σ(original_amount − amount)` das linhas revertíveis, restaura `amount = COALESCE(original_amount, amount)` e zera `original_amount`. O valor devolvido é exatamente o total decrementado, inclusive no caso cumulativo. As duas operações estão no mesmo `db.transaction`.
- Caso do critério de conclusão: 3 × 57.243 antecipadas por 160.000 resulta em 11.729 de desconto. O revert lê 11.729, as parcelas voltam a 57.243 cada e o membro volta ao total anterior. Confere.
- O filtro `revertible` inclui `paidAt IS NULL`, mas o use case bloqueia o revert inteiro se alguma parcela estiver paga (`revert-anticipation.use-case.ts:25`). Por isso o `SUM` nunca deixa de fora uma linha que tenha sido decrementada. Coerente.

### `anticipationDiscount` na listagem (RF-13)
- O cálculo considera só as linhas do período consultado. Isso é adequado, porque a antecipação move todas as parcelas antecipadas para a fatura corrente. O "lançamento antecipado" de que o RF-13 fala é justamente o grupo daquela fatura, e é nela que o desconto inteiro aparece.
- O mesmo vale para `anticipatedAt`/`anticipatedInstallmentsCount`, que também saem das linhas do período, e o `purchases-item.tsx:120` usa isso para decidir se o item está "antecipado". O badge "Antecipado" e o texto "com desconto de R$ X" aparecem e somem juntos. Em outros períodos, a compra mostra as parcelas restantes, que não tiveram desconto, com `anticipationDiscount = 0`, que é o correto.
- No modo `gap` com duas âncoras, cada fatura mostra o desconto das suas próprias linhas. Com vários membros na mesma compra, o grupo soma os descontos de todos. Os dois comportamentos são aceitáveis e o JSDoc em `cards.repository.interface.ts` documenta "in this period's rows".

### Desvio da subtarefa 3.3 (`bool_or` + decisão no use case, em vez de `NOT EXISTS`)
O desvio é aceitável. A semântica é a mesma: `original_amount` só é preenchido em linhas antecipadas, então `bool_or(original_amount IS NOT NULL)` restrito a `anticipated_at IS NOT NULL` equivale a "a cota tem alguma parcela com desconto". O `GROUP BY purchase_members.id` substitui o `selectDistinct` sem duplicar cotas. Em troca, a regra de negócio fica explícita e testada no use case (`reconcile-anticipations.use-case.ts:25`), com um teste que garante que âncoras, revert, reapply e `setPurchaseMemberAnticipation` não são chamados para a cota com desconto. O custo é trafegar as cotas com desconto do banco até a aplicação, o que é irrelevante nesse volume. Vale registrar o desvio no `3_task.md` ou no techspec para manter o contrato rastreável (Menor 4).

## Issues

### 🔴 Críticos
Nenhum.

### 🟠 Maiores
1. **Reversões concorrentes devolvem o desconto ao membro duas vezes.** Ver `api/src/modules/purchases/infra/purchases.repository.ts:388-416`. O `SELECT SUM(original_amount − amount)` roda sem lock. No READ COMMITTED do Postgres, dois `DELETE …/anticipate` simultâneos na mesma cota (duplo clique, retry de rede) podem ler o mesmo desconto `D`. O primeiro faz o UPDATE e o commit. O UPDATE do segundo espera o lock, reavalia o `WHERE` (que agora tem `anticipated_at` nulo) e atualiza 0 linhas. Mesmo assim, o segundo executa `purchase_members.amount + D`, e o total do membro fica inflado em `D`. Antes desta task o revert era idempotente, porque só atribuía nulos. O incremento introduziu a não-idempotência. O pré-check do use case não protege, porque as duas requisições passam por ele antes de qualquer commit.

   Correção sugerida: bloquear as linhas na leitura. O Postgres não aceita `FOR UPDATE` com agregação, então a soma passa para o JS, reaproveitando o util da própria task:
   ```ts
   const rows = await tx
     .select({ amount: installments.amount, originalAmount: installments.originalAmount })
     .from(installments)
     .where(revertible)
     .for('update')
   const discount = rows.reduce((sum, r) => sum + installmentDiscount(r.amount, r.originalAmount), 0)
   ```
   Assim, o segundo revert bloqueia no SELECT, relê as linhas já revertidas, que não casam mais com `revertible`, e calcula `discount = 0`. Uma alternativa mínima é só incrementar o membro quando `reverted.length > 0`, mas o lock também cobre um revert concorrente com uma nova antecipação.

### 🟡 Menores
1. **A restauração "defensiva" em `revertAnticipationInInvoice` é assimétrica.** Ver `api/src/modules/cards/infra/cards.repository.ts:411-413`. O método restaura `amount` da parcela, mas não devolve o desconto a `purchase_members.amount`. Se algum dia esse caminho for atingido (outro chamador, ou o filtro do use case removido), a soma das parcelas volta a ser o valor cheio enquanto o membro continua com o total reduzido, o que é pior do que não mexer em nada. Há duas saídas: transformar o método em no-op seguro para linhas com desconto, com `isNull(installments.originalAmount)` no `WHERE` (o reconcile já pula essas cotas), ou fazer a restauração completa como em `revertPurchaseMemberAnticipations`. A primeira é mais simples e mais segura.

2. **`revertedAmount` vem da leitura anterior ao revert.** Ver `revert-anticipation.use-case.ts:44`. O valor é calculado sobre `findAnticipatedInstallments`, lido fora da transação, e não sobre as linhas efetivamente revertidas. O techspec previa `revertPurchaseMemberAnticipations` retornando `{ count, restoredAmount }`. Sem concorrência o resultado é o mesmo. Com o Maior 1 corrigido, retornar o valor de dentro da transação deixaria o response fiel ao que foi gravado.

3. **A clamp de negativo não é aplicada em todos os lugares.** `installmentDiscount` (`api/src/utils/installment-discount.ts:4`) aplica `Math.max(…, 0)`, mas o `SUM` SQL do revert não. Hoje não há divergência, porque o pago nunca supera o cheio (validado na Task 2). Usar o util também no revert, como na correção do Maior 1, unifica a regra.

4. **Registrar o desvio da 3.3.** A subtarefa e o techspec (`§ API › findAnticipatedPurchaseMembers`) ainda descrevem `NOT EXISTS` no SQL. Uma nota no `3_task.md` evita que o `execute-review` aponte divergência com o techspec.

5. **O reconcile não informa as cotas ignoradas.** Cotas com desconto são puladas em silêncio, e `cotasAfetadas` não as conta. O resultado está correto, mas um contador opcional (`cotasIgnoradas`) permitiria ao front explicar por que uma cota não mudou de modo. Também vale saber que uma cota com uma âncora com desconto e outra sem desconto é ignorada por inteiro. Isso está conforme o techspec ("qualquer installment"), mas é bom ter em mente.

### 🟢 Positivos
- **A restauração está correta e atômica.** A leitura do desconto, o restore das parcelas e a devolução ao membro acontecem na mesma transação. O comentário explica por que o desconto é lido antes do UPDATE (o `RETURNING` só vê os valores novos).
- **Não há estado extra.** O desconto é recalculado a partir das próprias linhas (`original_amount − amount`), aproveitando o que a Task 2 deixou gravado. Isso funciona também no caso cumulativo.
- **Util puro e testado.** `installmentDiscount` isola a regra, trata `null` e negativo, e o spec reproduz os números reais do critério (11.729).
- **Os testes usam o cenário motivador.** `revert-anticipation.use-case.spec.ts` confere `revertedAmount: 171729` para 3 × 57.243 pagas por 160.000. O spec do reconcile verifica, para a cota com desconto, as quatro interações que não podem acontecer.
- **A decisão do reconcile está no domínio,** com um comentário claro sobre o motivo (o desconto reflete o que o banco cobrou e não depende do modo do cartão).
- **O contrato HTTP foi atualizado** (`anticipationDiscount: z.number()` no response schema) e o campo tem JSDoc com o escopo do período.

## Próximo passo
Corrigir o Maior 1 (`FOR UPDATE` na leitura do desconto, de preferência reaproveitando `installmentDiscount`) e, se possível, o Menor 1 (guard `isNull(originalAmount)` em `revertAnticipationInInvoice`). Os dois são pequenos e estão no mesmo repositório. Depois disso, seguir para a Task 4.0. Continua valendo a recomendação da review da Task 2: não fazer deploy das Tasks 2, 3 e 4 separadamente.

## Resolução dos issues

- **Maior 1** — resolvido: `revertPurchaseMemberAnticipations` faz `SELECT … FOR UPDATE` das linhas reversíveis, soma o desconto em JS (`installmentDiscount`) e só então atualiza `installments` por `id` e devolve o desconto ao membro. Um revert concorrente bloqueia no lock e, ao prosseguir, encontra 0 linhas → desconto 0 (idempotente).
- **Menor 1** — resolvido: `revertAnticipationInInvoice` não restaura mais `amount`; ganhou guard `isNull(installments.originalAmount)`, então o reconcile nunca move linhas com desconto.
- **Menor 2** — resolvido: o repositório retorna `{ count, restoredAmount }` calculado dentro da transação; o use case repassa.
- **Menor 3** — resolvido como consequência do Maior 1 (soma via `installmentDiscount`, com piso em 0).
- **Menor 4** — resolvido: desvio registrado em `3_task.md` (3.3) e `techspec.md`.
- **Menor 5** — mantido (contador `cotasIgnoradas` opcional, fora do escopo).

Revalidação: `npx tsc --noEmit -p .` limpo; `npx vitest run` 60/61 (falha pré-existente dependente de data).
