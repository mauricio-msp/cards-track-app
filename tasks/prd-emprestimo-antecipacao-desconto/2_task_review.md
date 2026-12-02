# Review — Task 2.0 API: antecipação com valor pago

> Task: `tasks/prd-emprestimo-antecipacao-desconto/2_task.md`

## Veredito
**APROVADO COM OBSERVAÇÕES**

## Resumo
`PATCH /api/purchases/:pmId/anticipate` agora aceita `paidAmount` opcional, em centavos. O use case soma o valor cheio das parcelas selecionadas, rejeita pago maior que o cheio (`InvalidPaidAmountError` → 400), rateia com `splitPaidAmount` e repassa `paidAmounts` ao repositório. Dentro da mesma transação que move as parcelas, o repositório grava `original_amount = COALESCE(original_amount, amount)` e o novo `amount`, e decrementa `purchase_members.amount` pelo desconto. O response passou a trazer `fullAmount` e `discount`. A soma é exata, a atomicidade está correta e o revert da Task 3 terá todos os dados de que precisa. Não há problemas críticos nem maiores.

Escopo revisado: apenas os trechos da Task 2.0. O working tree também tem mudanças de outras features (rota `DELETE …/anticipate`, `findAnticipatedInstallments`, `revertPurchaseMemberAnticipations`, novos erros de revert), que ficaram fora desta review.

## Verificação
- Typecheck (`npx tsc --noEmit -p .` em `api/`): OK, sem erros.
- Lint (`npx biome check`): `split-paid-amount.ts` e `split-paid-amount.spec.ts` passam. `anticipate-purchase.use-case.ts` e o `.spec.ts` acusam erro de formato apenas por CRLF no working copy (no HEAD o arquivo é LF). O problema já existia, não foi introduzido pela task e não envolve regras de lint.
- Testes (`npx vitest run` em `api/`): 52/53. Os testes novos de `split-paid-amount.spec.ts` (5) e os da seção `paidAmount` de `anticipate-purchase.use-case.spec.ts` (5) passam. A única falha já existia e não tem relação com a task: `get-invoice-payment-summary.use-case.spec.ts > sets isLate to null for current period` depende da data atual.

### Conferência monetária (critério de conclusão)
- 3 × 57.243 = 171.729 centavos. Com pago 160.000: `base = 53.333`, `resto = 1`, rateio `[53.333, 53.333, 53.334]` (resto na parcela de maior `number`). Soma = 160.000, então a fatura atual recebe exatamente +R$ 1.600,00.
- `discount = 171.729 − 160.000 = 11.729`, ou seja, R$ 117,29. Confere.
- `splitPaidAmount` só usa aritmética inteira (`Math.floor` sobre inteiros, resto por subtração), sem ponto flutuante acumulado. `base·n + resto = paid` por construção.

### Atomicidade
- O re-point das parcelas, as gravações de `amount`/`original_amount` e o decremento de `purchase_members.amount` acontecem no mesmo `db.transaction` (`purchases.repository.ts:282-346`). O `return` antecipado na linha 318 sai do callback sem erro e confirma só o re-point, que é o caminho sem desconto, como esperado.
- O desconto gravado no membro (linha 339) é calculado dentro da transação a partir dos `amount` atuais das linhas, e não a partir do `fullAmount` lido fora dela. Assim, `purchase_members.amount` e `Σ installments.amount` ficam coerentes mesmo se algo mudar entre a leitura do use case e a escrita.
- `markPurchaseMemberAnticipated` continua fora da transação (ver Menor 3). Isso já existia e não afeta valores.

### Prontidão para o revert (Task 3)
- Cada linha com desconto guarda o valor cheio em `original_amount`. O revert pode restaurar com `amount = COALESCE(original_amount, amount)`.
- O decremento aplicado em `purchase_members.amount` é exatamente `Σ(original_amount − amount)` das linhas afetadas. O revert pode recalcular esse valor a partir das próprias linhas (antes do update, na mesma transação) e incrementá-lo de volta, sem guardar estado extra. Isso vale também cumulativamente, se uma linha for antecipada com desconto mais de uma vez: `COALESCE` preserva o primeiro original e os decrementos somam `original − amount final`.
- Faltam, mas já estão previstos na Task 3: `findAnticipatedInstallments` precisa devolver `originalAmount`, e `revertPurchaseMemberAnticipations` (`purchases.repository.ts:377-404`) precisa restaurar `amount`, limpar `original_amount` e devolver o valor ao membro. Ver Menor 1 sobre a janela entre as tasks.

## Issues

### 🔴 Críticos
Nenhum.

### 🟠 Maiores
Nenhum.

### 🟡 Menores
1. **Janela de inconsistência entre a Task 2 e as Tasks 3/4.** Hoje `revertPurchaseMemberAnticipations` (`purchases.repository.ts:381-386`) devolve as parcelas à fatura de origem sem restaurar `amount`. O reconcile de cards também ainda não pula cotas com desconto. Se a API desta task for para produção sozinha e alguém desfizer uma antecipação com desconto, as parcelas voltam às faturas futuras com o valor rateado e o membro continua com o total reduzido. Não há perda de dado, porque `original_amount` permanece preenchido e a Task 3 consegue corrigir. Mesmo assim, o recomendado é não fazer deploy das Tasks 2, 3 e 4 separadamente.

2. **Rateio pode gerar parcela de R$ 0,00.** O DTO só exige `paidAmount > 0`. Com `paidAmount < anticipateCount` (ex.: 2 centavos para 3 parcelas), `splitPaidAmount` produz `[0, 0, 2]`. É um caso extremo e não um bug de soma, mas parcelas zeradas podem confundir a listagem e as métricas. Se fizer sentido para o negócio, dá para validar no use case:
   ```ts
   if (paidAmount !== undefined && paidAmount < selected.length) {
     throw new InvalidPaidAmountError(/* or a dedicated min-amount error */)
   }
   ```
   A outra opção é documentar que o caso é aceito.

3. **`markPurchaseMemberAnticipated` fora da transação.** Ver `anticipate-purchase.use-case.ts:67-76`. Se o segundo write falhar, as parcelas ficam movidas, com desconto aplicado, mas a cota fica sem `anticipatedAt`. Isso já existia e a task não piorou. Como `relocateInstallmentsToCurrentInvoice` já recebe `purchaseMemberId`, mover o `set({ anticipatedAt })` para dentro da transação seria simples e eliminaria o estado parcial.

4. **Contrato `paidAmounts` ⊆ `installmentIds` não é verificado.** O repositório atualiza qualquer `id` recebido em `paidAmounts` (`purchases.repository.ts:322-337`), mesmo que não esteja em `installmentIds`. Hoje o único chamador passa o mesmo `selected`, então não há bug. Um comentário no JSDoc da interface (`purchases.repository.interface.ts:95`) ou um guard barato evitaria uso incorreto no futuro.

5. **SELECT extra para ler `currentTotal`.** Ver `purchases.repository.ts:322-326`. O valor poderia vir de um `RETURNING { id, amount }` no próprio update de re-point (linhas 309-316), economizando uma ida ao banco. É opcional, já que N ≤ 10.

6. **O critério da task não é exercitado com os números reais.** Os testes usam 25.000 de 30.000. Um caso com `57243 × 3` e `paidAmount: 160000`, verificando `discount: 11729` e a soma dos `paidAmounts`, documentaria o critério de conclusão (R$ 1.600,00 / R$ 117,29) direto no spec.

7. **Fixture sem `amount`.** Em `anticipate-purchase.use-case.spec.ts:143`, `findUnpaidFutureInstallments` devolve `{ id, number }` sem `amount`, o que não corresponde mais ao tipo `FutureInstallment`. O teste passa porque lança erro antes do `reduce`, e o `vi.fn()` esconde a divergência de tipo. Basta incluir `amount: 10000` para manter a fixture fiel ao contrato.

### 🟢 Positivos
- **`splitPaidAmount` puro e correto.** `api/src/utils/split-paid-amount.ts:9-23`: aritmética inteira, preserva a ordem de entrada, escolhe a parcela de maior `number` independente da ordem (cobre o modo `tail`) e trata `rows = []`. O JSDoc explica a regra.
- **Desconto calculado no banco, dentro da transação.** `purchases.repository.ts:322-345`: o decremento do membro usa os valores persistidos, não os enviados pelo use case, o que torna a coerência entre `purchase_members.amount` e `Σ installments.amount` independente de leituras anteriores. `COALESCE(original_amount, amount)` garante que a primeira gravação vence.
- **Comportamento sem `paidAmount` inalterado.** O repositório sai logo após o re-point quando `paidAmounts` é `undefined`, e o spec confere `paidAmounts: undefined` e `discount: 0` (RF-10).
- **Validação antes de qualquer escrita.** `InvalidPaidAmountError` é lançado antes do `relocate`, e o spec confere `relocate` não chamado. A mensagem segue o techspec com formatação BRL, e o controller mapeia o erro para 400.
- **Observabilidade conforme o techspec.** `log.info({ pmId, count, fullAmount, paidAmount, discount })` só no sucesso, sem dados pessoais.
- **Contrato da rota atualizado.** `fullAmount` e `discount` no response 200, e `paidAmount` como `int().positive().optional()` no DTO, em centavos.
- **Testes cobrem os modos `gap` e `tail`, além dos limites** (pago igual ao cheio, pago maior que o cheio, sem pago).

## Próximo passo
Seguir para a Task 3.0 (revert restaurando `amount`/`original_amount` e `purchase_members.amount`). Antes de qualquer deploy, as Tasks 2, 3 e 4 devem estar concluídas (Menor 1). Os Menores 3 e 6 são baratos e podem entrar junto com a Task 3, que volta a mexer no mesmo repositório e no mesmo spec.

## Resolução dos issues

- **Menor 1** — endereçado pela Task 3.0 (revert/reconcile com desconto); não fazer deploy de 2.0 isolada.
- **Menor 2** — resolvido: `assertValidPaidAmount` no use case rejeita `paidAmount < N` (cada parcela mantém ≥ 1 centavo); `InvalidPaidAmountError` passou a receber a mensagem.
- **Menor 3** — mantido: `markPurchaseMemberAnticipated` fora da transação é comportamento pré-existente; fora do escopo.
- **Menor 4** — mantido: único chamador passa os mesmos ids; sem bug.
- **Menor 5** — resolvido: `currentTotal` vem do `RETURNING` do update de relocação (sem SELECT extra).
- **Menor 6** — resolvido: teste com os números reais (3 × 57.243, pago 160.000 → [53.333, 53.333, 53.334], desconto 11.729).
- **Menor 7** — resolvido: fixture com `amount`.

Revalidação: `npx tsc --noEmit -p .` limpo; `npx vitest run` 54/55 (falha pré-existente dependente de data).
