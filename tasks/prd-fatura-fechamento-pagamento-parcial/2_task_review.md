# Review — Task 2.0 Competência manual-aware nos fluxos existentes

> Task: `tasks/prd-fatura-fechamento-pagamento-parcial/2_task.md`

## Veredito
**APROVADO COM OBSERVAÇÕES**

## Resumo
Todos os pontos que decidem "em qual fatura cai a data X" (criação de compra, antecipação, reversão, listagem/`targetBill` e job de assinaturas) passaram a usar `resolveInvoiceCompetence` com os fechamentos manuais do cartão. Sem fechamentos o resultado é o mesmo de antes, e a suíte existente passa sem mudar nenhuma expectativa. As observações abaixo são sobre o job de assinaturas: a deduplicação nova não tem teste, e a mudança amplia um bug que já existia na compra recorrente com vários membros. Nenhuma delas bloqueia a Task 3.0.

## Verificação
- Typecheck (`npx tsc --noEmit`, api): OK
- Lint (`npx biome check` nos arquivos tocados): OK, sem erros. Há 6 warnings `suppressions/unused` pré-existentes em `cards.repository.ts` (~L366–369), fora do diff desta task.
- Testes (`npx vitest run`, api): OK, 224/224 passando (27 arquivos)
- Web: não foi tocado nesta task, então não foi verificado.

## Issues

### 🔴 Críticos
Nenhum.

### 🟠 Maiores

1. **`api/src/jobs/ensure-subscription-purchases.job.ts:81-102`: a deduplicação não tem teste.**
   A subtask 2.6 pede "assinatura com `billingDay` dentro da janela manual é gerada **uma única vez** (sem perder nem duplicar o mês)". O spec novo cobre só `planSubscriptionPurchases`, ou seja, a parte de "não perder". A parte de "não duplicar" mudou de critério (antes era a fatura do mês, agora é `purchase_date` dentro do mês-calendário) e não tem nenhum teste. Ela é justamente a parte mais sensível da troca de critério.
   Sugestão: extrair o filtro para uma função pura e testá-la. Assim o critério de dedup fica explícito e testado sem precisar de banco:
   ```ts
   export function chargeWindow(now: Date): { from: string; to: string } {
     return {
       from: toDateOnly(new Date(now.getFullYear(), now.getMonth(), 1)),
       to: toDateOnly(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
     }
   }
   export function selectMissingCharges(planned: SubscriptionWithMonth[], chargedSubIds: Set<string | null>) {
     return planned.filter(p => !chargedSubIds.has(p.sub.id))
   }
   ```
   Casos a testar: cobrança já existente no mês, mas lançada em C+1 → não recria; cobrança do mês anterior → recria; janela em fevereiro e em dezembro (virada de ano).

2. **`api/src/modules/purchases/infra/purchases.repository.ts:146` + job: cobrança duplicada em compra recorrente com vários membros (o bug já existia, mas a task amplia o efeito).**
   `createPurchase` com `isRecurring` cria uma `subscription` por membro, mas a compra inicial guarda só o `subscriptionId` do **primeiro** membro. A parcela dos outros membros já está nessa compra. No mesmo mês, o job não encontra compra com o `subscriptionId` dos membros 2..N e lança de novo a cobrança deles.
   Antes, isso só acontecia quando a competência da data de cobrança era o mês corrente. Agora o job gera a cobrança sempre, então a duplicação passa a ocorrer para **qualquer** `billingDay`. Hoje não há assinaturas ativas no banco, então o impacto atual é nulo. Ainda assim, a mudança tira a "proteção acidental" que existia.
   Sugestão (causa raiz, fora da Task 2.0, mas deve ser registrada): na compra recorrente, criar uma compra por membro, cada uma com o seu `subscriptionId`, ou recusar recorrência com mais de um membro no DTO. Alternativa no job: na deduplicação, considerar também `purchase_members.member_id` + `purchases.card_id` das compras recorrentes do mês.

### 🟡 Menores

1. **`ensure-subscription-purchases.job.ts:75-77`: uma query `findManualClosings` por cartão (N+1).** O volume é baixo e o job roda uma vez por dia, então é aceitável. Uma alternativa é uma query só com `inArray(invoices.cardId, cardIds)` e agrupar em memória, ou um `findManualClosingsByCards(db, cardIds)` em `db/queries/invoices.ts`.

2. **Job sem transação (pré-existente):** `purchases`, `purchase_members` e `installments` são inseridos fora de uma `db.transaction`, e duas execuções concorrentes do job podem duplicar a cobrança, porque não existe índice único. Não foi introduzido agora. Fica registrado para quando o job for revisitado, por exemplo envolvendo cada assinatura em `db.transaction(tx => …)`, que agora fica natural porque `getOrCreateInvoice` aceita `tx`.

3. **Ponto de atenção para a Task 3.0:** o job lança no início do mês cobranças com data futura (ex.: dia 02 lança a cobrança do dia 25). Se a fatura C for fechada manualmente **depois** que a cobrança foi lançada em C e **antes** da data dela, quem corrige é a realocação do `close` (compras com `purchase_date >= closedAt` de C para C+1). Confirme na 3.0 que essa realocação inclui as compras de assinatura (`subscription_id` não nulo), como a techspec prevê, e cubra isso com um teste.

4. **`create-purchase.use-case.spec.ts:144`: o teste "does not move loans"** não verifica que `findManualClosings` **não** é chamado para empréstimo, que é a otimização feita na linha 48 do use-case. Basta um `expect(repo.findManualClosings).not.toHaveBeenCalled()`.

5. **`api/src/utils/is-bill-closed.ts`: código morto** que ainda usa `calculateInvoiceCompetence` sem considerar fechamentos manuais. Não tem chamadores. Para não ser reutilizado por engano, remova o arquivo ou migre para `resolveInvoiceCompetence`.

6. **`relocateInstallmentsToCurrentInvoice`:** o nome ficou um pouco impreciso, porque agora o destino vem pronto de quem chama. O JSDoc na interface já esclarece isso, então não há ação necessária. Se houver refactor futuro, `relocateInstallmentsToInvoice` descreve melhor.

### 🟢 Positivos
- **O bug pré-existente do job foi corrigido na causa raiz:** assinatura cobrada depois do fechamento natural nunca era gerada, porque a competência ≠ mês corrente. Agora toda assinatura gera a cobrança do mês, alocada na fatura certa, e a deduplicação por data de cobrança não depende da fatura onde a cobrança caiu. A transição é segura: o código antigo só criava compras com `purchase_date` dentro do mês corrente, então o novo critério enxerga as compras antigas.
- **`planSubscriptionPurchases` virou função pura e testável:** cobre a cobrança após o fechamento natural, a janela manual, o clamp para meses curtos e o isolamento dos fechamentos por cartão.
- **Montagem da data do job:** o par `new Date(\`${str}T00:00:00\`)` + string manual deu lugar a `new Date(y, m, d)` + `toDateOnly`, o que é mais simples e sem ambiguidade de fuso.
- **`relocateInstallmentsToCurrentInvoice`:** passou a receber a competência já resolvida, então a regra de negócio fica no use-case e o repositório só persiste. Também reaproveita `getOrCreateInvoice(tx, …)` dentro da transação, eliminando um select→insert duplicado.
- **Empréstimo preservado:** continua alocado pela data de cobrança, e `findManualClosings` nem é consultado para `kind = 'loan'`.
- **`revert-anticipation`:** com C fechada manualmente, a competência corrente avança e a reversão de parcelas que estão em C é bloqueada. O comentário explica por quê.
- **Testes de borda das specs** batem com a 2.6: data dentro e fora da janela manual, empréstimo, âncora C+1 na antecipação e bloqueio na reversão. Os mocks existentes ganharam `findManualClosings: []` sem alterar nenhuma expectativa.
- **Decisões de escopo da 2.5 corretas e documentadas:** não existe `update-purchase` que recalcule a fatura, e `chat-snapshot` só monta texto, sem calcular competência. O script one-off `reconstruct-anticipations.ts` ficou fora.

## Próximo passo
Pode seguir para a Task 3.0. Recomendado antes ou junto com ela: o teste da deduplicação do job (Maior 1) e registrar o bug da recorrência com vários membros (Maior 2) como pendência própria, já que ele é anterior a esta feature. Na 3.0, garanta que o `close` realoque as compras de assinatura (Menor 3).
