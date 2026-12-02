# Review — Task 3.0 API: consultar, fechar e reabrir fatura

> Task: `tasks/prd-fatura-fechamento-pagamento-parcial/3_task.md`

## Veredito
**APROVADO COM OBSERVAÇÕES**

## Resumo
A task entregou o módulo `invoices` com `GET /invoice`, `GET /invoice/close-preview`, `POST /invoice/close` e `POST /invoice/reopen`. A seleção da janela e o plano de deslocamento das parcelas viraram funções puras testadas. O fechamento e a reabertura rodam em transação única no repositório. A lógica está correta, inclusive nos cenários encadeados (C fechada manualmente → fechar C+1 → reabrir na ordem inversa), e o teste de integração real (transação com rollback) confirmou ida e volta exatas. Não há críticos. Ficam três maiores não bloqueantes: o flag `canReopen` diverge da regra do use-case, falta o teste de assinatura pedido na 3.7 e na review 2.0, e o desvio de contrato ainda não está registrado na techspec.

## Verificação
- Typecheck (`npx tsc --noEmit -p .` em `api/`): OK
- Lint (`npx biome check` nos arquivos tocados): OK. Há 6 warnings pré-existentes em `cards.repository.ts` (suppressions/unused), fora do escopo.
- Testes (`npx vitest run` em `api/`): OK, 250/250 (29 arquivos)
- Integração real (script fora do repo, Postgres em transação com rollback): preview, close, reopen e restauração exata confirmados pelo implementador.

## Issues

### 🔴 Críticos
Nenhum.

### 🟠 Maiores

1. **`get-invoice.use-case.ts:78`: `canReopen` não reflete o bloqueio do `ReopenInvoiceUseCase`.**
   O use-case de reabertura (`reopen-invoice.use-case.ts:34-36`) recusa com 409 (`InvoiceReopenBlockedError`) quando a fatura seguinte também foi fechada manualmente. Mesmo assim, `GET /invoice` devolve `canReopen: true` nesse cenário, e a web (7.0) vai mostrar a ação "Reabrir" e só falhar no clique. Os flags são o contrato que a UI usa para decidir as ações (RF-8/RF-16), então precisam ter a mesma regra. Os `closings` já estão carregados no use-case:
   ```ts
   const nextClosed = closings.some(c => samePeriod(c, addMonths(period, 1)))
   // ...
   canReopen: closedAt !== null && beforeNaturalClosing && !nextClosed,
   ```
   Cubra com um teste no `describe('GetInvoiceUseCase')`. O ideal é extrair a regra para um helper de domínio compartilhado, por exemplo `canReopenInvoice(period, closedAt, closings, card, today)` em `open-invoice.ts`, usado pelo get e pelo reopen, para as duas regras não divergirem de novo.

2. **Teste de compra de assinatura na janela ausente (3.7 e Menor 3 da review 2.0).**
   A task pede explicitamente "compra de assinatura com data futura dentro da janela (lançada pelo job antes do fechamento) — deve ser realocada". Funcionalmente está coberto, porque assinatura é `kind = 'purchase'` e o filtro é só por `kind` e data. Mas não existe teste que fixe esse comportamento. Se alguém um dia filtrar `subscriptionId IS NULL`, nada quebra. Adicione um caso em `reallocation.spec.ts`. Para isso, o tipo genérico precisa aceitar `subscriptionId`, o que já acontece porque `T extends {…}` aceita campos extras:
   ```ts
   { id: 'subscription-future', purchaseDate: '2026-12-02', kind: 'purchase' as const, subscriptionId: 'sub-1' },
   // expect it to be selected
   ```
   Pelo mesmo motivo, vale um caso explícito de compra à vista (1x), que a 3.7 também lista. Hoje ele só está implícito em `selectPurchasesToMove`.

3. **Desvio de contrato de `POST /close` e `POST /reopen` não registrado na techspec.**
   A techspec (`§ Interfaces e Contratos`) define `{ invoice: InvoiceDto, affectedPurchases }`. O implementado é `{ month, year, closedAt, affectedPurchases }` (close) e `{ month, year, affectedPurchases }` (reopen).
   **Avaliação: o desvio é aceitável.** A web invalida `['cards']`, o que já refaz `GET /invoice`. Devolver `InvoiceDto` obrigaria close/reopen a recompor status, bruto e pagamentos (que entram na 4.0), acoplando os use-cases ao `GetInvoiceUseCase` sem ganho real. Os dados retornados bastam para o toast ("N compras movidas") e para o log de auditoria.
   **Ação necessária:** atualize a tabela de contratos da techspec, porque as tasks 6.0 e 7.0 se baseiam nela (`7_task.md` referencia `§ Interfaces e Contratos`). Sem isso, a web pode implementar o schema Zod esperando `invoice` e quebrar no parse.

### 🟡 Menores

1. **`InvoiceNotOpenError` ficou sem uso (guarda defensiva de RF-8 omitida).** O raciocínio no JSDoc de `close-invoice.use-case.ts:13-17` está correto: `calculateInvoiceCompetence` manda `date >= closing` para a fatura seguinte, então a fatura aberta resolvida sempre tem `natural > today`. Mesmo assim, a techspec pede a guarda como defensiva, e ela custa uma linha. Ela também protege contra uma mudança futura no cálculo de competência, que geraria janela vazia e um `closed_at` gravado em fatura já fechada:
   ```ts
   if (window.from >= window.to) throw new InvoiceNotOpenError()
   ```
   Sem a guarda, a classe em `CONFLICTS` (`handle-invoice-error.ts:11`) é código morto.

2. **Specs agrupados em um arquivo.** A techspec pede um `*.use-case.spec.ts` por use-case, mas os quatro estão em `application/use-cases/invoice-use-cases.spec.ts`. O arquivo é legível e o `makeRepo` compartilhado justifica a escolha. É só uma divergência de convenção em relação aos módulos `cards`/`purchases`. Opcional: separar quando a 4.0 adicionar os use-cases de pagamento.

3. **O teste de integração da realocação ficou fora do repositório** (scratchpad). O SQL de `movePurchases` (join `installments` → `purchase_members` → `invoices` e updates em lote) não tem regressão automatizada. Isso está alinhado com a task, porque o projeto não tem setup de banco para testes. Se esse setup for introduzido, este é o primeiro candidato. Vale ao menos registrar o roteiro do script em `tasks.md` ou num comentário, para reuso manual.

4. **`handle-invoice-error.ts:25`: `err instanceof Error &&` é redundante**, porque o `some(E => err instanceof E)` já estreita o tipo. É só cosmético.

5. **`invoices.repository.ts:25`: o construtor tipa `typeof Db`**, mas os helpers usam `DbOrTx`. O script de integração passa um `tx` (transações internas viram savepoints), o que funciona. Tipar o construtor como `DbOrTx` deixaria isso explícito e evitaria cast no teste.

6. **`reopenInvoiceDto` / `invoicePeriodQueryDto`: `year` sem limites.** Aceita `year: -5` ou `99999`. Não há risco, porque a busca só não encontra a fatura e retorna 409/404. Um `.min(2000).max(2100)` dá erro 400 mais claro.

### 🟢 Positivos
- **Funções puras para a lógica sensível.** `selectPurchasesToMove` (janela `[from, to)`, exclui empréstimo) e `planInstallmentShifts` (ignora antecipadas, agrupa por fatura destino, ordenado) isolam exatamente o que a 3.7 pedia testar sem banco. O teste "closing then reopening restores the original invoices" prova a reversibilidade no nível do plano.
- **Reversão determinística sem coluna de rastreio**, como a techspec prevê. O bloqueio `InvoiceReopenBlockedError` quando C+1 também está fechada é uma boa decisão de causa raiz. Sem ele, compras empurradas C → C+1 → C+2 voltariam só para C+1, e a reabertura não seria exata. A mensagem orienta o usuário a reabrir a seguinte primeiro.
- **Encadeamento correto.** Fechar com C já fechada manualmente fecha C+1 (coberto em teste), e a janela de C+1 (`[hoje, natural(C+1))`) captura as compras que vieram de C. Analisei o cenário Dez (28/11) → Jan (01/12) → reabrir Jan → reabrir Dez: o resultado bate com `resolveInvoiceCompetence` em cada passo.
- **Transação única** em close e reopen, com `getOrCreateInvoice(tx, …)` reaproveitado tanto para gravar `closed_at` numa fatura ainda sem linha quanto para os destinos das parcelas. Contra duplo clique, o `UPDATE invoices` serializa as duas transações, e a segunda não encontra mais candidatos em C.
- **`findInvoiceGrossTotal` extraído para `db/queries/invoices.ts`**, com `cards.repository#findMonthTotalAmount` delegando. Assim, "Total da Fatura" e `GET /invoice` não podem divergir (RF-10/13).
- **Ownership** via `findCard(cardId, userId)` em todas as operações (`cards.owner_user_id`). `cardId` é validado como UUID e o body do reopen por Zod.
- **`handleInvoiceError` compartilhado:** mapeia 404/409 e deixa 500 com `log.error` e mensagem PT-BR, sem duplicar `try/catch` nos quatro controllers. O log de auditoria `invoice manually closed|reopened` segue `§ Observabilidade`.
- **Flags com semântica clara.** `canClose`/`canAddPayment` só valem na fatura aberta, e `canReopen` respeita a data natural. Os testes cobrem fatura aberta, fechada manualmente, próxima aberta após fechamento, fatura passada (paga) e reabertura expirada.
- **Testes com relógio fixo** (`vi.useFakeTimers` + `setSystemTime`) e um cartão de exemplo comentado, o que torna as datas das janelas fáceis de conferir.

## Próximo passo
Pode seguir para a Task 4.0. Antes da 7.0 (web de fechar/reabrir), resolva o Maior 1 (`canReopen` alinhado ao bloqueio) e o Maior 3 (atualizar a techspec com o contrato real de close/reopen). O Maior 2 (teste de assinatura e de compra à vista) é rápido e pode entrar já na 4.0. Os menores são opcionais. O Menor 1 (guarda `InvoiceNotOpenError`) é recomendado porque custa uma linha.
