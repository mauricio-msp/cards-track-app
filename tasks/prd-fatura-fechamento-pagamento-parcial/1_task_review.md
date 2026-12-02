# Review — Task 1.0 Fundação de dados e domínio

> Task: `tasks/prd-fatura-fechamento-pagamento-parcial/1_task.md`

## Veredito
**APROVADO COM OBSERVAÇÕES**

## Resumo
A task entregou a coluna `invoices.closed_at`, a tabela `invoice_payments`, os utilitários puros (`invoice-dates`, `resolve-invoice-competence`), o cálculo de status derivado (`computeInvoiceStatus`), os erros de domínio e as queries compartilhadas (`findManualClosings`, `getOrCreateInvoice`, `findPaymentsTotalFromPeriod`). A implementação segue fielmente a techspec (§ Modelo de Dados, Utilitários puros, Queries compartilhadas, Domínio), sem mudança de comportamento visível. Não há críticos nem maiores; ficam observações menores e um ponto de processo (subtask 1.2).

## Verificação
- Typecheck (`npx tsc --noEmit -p .` em `api/`): OK
- Lint (`npx biome check` nos 11 arquivos da task): OK — sem fixes aplicados
- Testes (`npx vitest run` em `api/`): OK — 212 passando (26 arquivos)
- Web: não se aplica (a task não toca `web/`)

## Issues

### 🔴 Críticos
Nenhum.

### 🟠 Maiores
Nenhum.

### 🟡 Menores

1. **Subtask 1.2 aplicada manualmente, não via `drizzle-kit push`** (observação de processo, não de código).
   Desvio justificado: o diff do push incluía `DROP COLUMN` com dados (`income_settings.income_pays_next_month`, `extra_incomes.pays_next_month`) vindos de outro trabalho não commitado. Foram aplicados em transação só os 4 statements aditivos gerados pelo drizzle-kit (CREATE TABLE, ADD COLUMN, FK, índice). Como o `push` não usa snapshots, não há divergência de estado do drizzle. Fica o registro de que o `push` restante (com os drops) **ainda está pendente** e precisa de decisão consciente do usuário fora desta feature; vale anotar isso em `tasks.md`/entrega para não ser confundido com pendência desta task.

2. **`api/src/db/queries/invoices.ts:17` — cast `r.closedAt as string`.**
   Seguro na prática (o `WHERE` tem `isNotNull`), mas o Drizzle não estreita o tipo e o cast esconde isso. Alternativa sem cast:
   ```ts
   return rows.flatMap(r => (r.closedAt ? [{ month: r.month, year: r.year, closedAt: r.closedAt }] : []))
   ```

3. **`api/src/db/queries/invoices.ts:45-49` — `raced` pode ser `undefined` no tipo real.**
   A assinatura promete `Promise<InvoiceRow>`, mas se a segunda `SELECT` não achar linha (cenário improvável, ex.: rollback da transação concorrente após o conflito) retorna `undefined` silenciosamente. Sugestão: falhar explicitamente.
   ```ts
   if (!raced) throw new Error(`Invoice ${cardId} ${month}/${year} not found after insert conflict`)
   return raced
   ```

4. **`api/src/modules/invoices/domain/errors/invoices.errors.ts` — erros sem `this.name`.**
   O padrão em `modules/cards/domain/errors` define `this.name = '<ClassName>'` em cada erro. Não afeta `instanceof`, mas ajuda nos logs (`log.error(err)`). Sugestão: adicionar `this.name = 'InvoiceNotOpenError'` etc., por consistência.

5. **`invoices.errors.ts:21` — formatação monetária `R$1234.56`.**
   Usa ponto decimal e sem espaço (mesmo padrão de `create-purchase.use-case.ts:70`, então é consistente com o legado), mas a mensagem é exibida ao usuário em PT-BR. Considerar `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })` — pode ficar para quando a mensagem for de fato exposta no web (task de pagamentos).

6. **`invoice-status.ts:35` e `queries/invoices.ts:38` — `new Date(year, month, dueDay)` com `dueDay` 29–31.**
   O DTO aceita `dueDay` até 31; em fevereiro (ou meses de 30 dias) a data transborda para o mês seguinte (ex.: 31/02 → 03/03), deslocando `dueDate` e, por consequência, o status `paid`. É **comportamento pré-existente** (`calculateInvoiceCompetence`, `purchases.repository.ts:109/202/373` usam a mesma regra), então manter consistente é a escolha certa nesta task; apenas registrar como débito conhecido.

7. **Cobertura de testes — pequenos complementos opcionais.**
   - `invoice-status.spec.ts`: faltam os casos "fechada manual + pagamentos ≥ bruto → `paid`" e "fechada manual com `today` após a data natural mas antes do vencimento" (`closingDate` continua o manual). Baratos de adicionar.
   - As três queries de `db/queries/invoices.ts` não têm teste (o projeto não tem setup de integração com banco e a task não exigiu); serão exercitadas indiretamente pelos use-cases das próximas tasks. Sem ação agora.

### 🟢 Positivos
- **Não-regressão bem garantida**: `resolve-invoice-competence.spec.ts` compara com `calculateInvoiceCompetence` numa tabela de datas × 3 configurações de cartão (inclui virada de ano e `dueDay` pequeno com offset grande) — exatamente a mitigação de risco "Alto" da techspec.
- **`resolveInvoiceCompetence`** é pequeno, puro e termina sempre (o período só avança e as closings são finitas); trata closings encadeadas (C e C+1) e ignora horário via `toDateOnly`, com teste específico para isso.
- **`addMonths`** com aritmética de índice (`year * 12 + month + n`) e módulo positivo resolve meses negativos e saltos múltiplos sem `while` — testado em dez→jan, jan→dez e +14.
- **`computeInvoiceStatus`** segue as regras da techspec à risca (paid → closed → open, comparação por dia em `YYYY-MM-DD`), cobre "bruto 0 não vira paga antes do vencimento" e devolve `closingDate`/`naturalClosingDate`/`closedManually` já no formato do `InvoiceDto`.
- **`getOrCreateInvoice`** trata a corrida de inserção com `onConflictDoNothing` sobre o índice único `card_month_year_idx` + releitura — mais robusto que o padrão select→insert duplicado nos repositórios atuais.
- **`DbOrTx`** derivado do tipo do `db.transaction` permite compor as queries dentro das transações dos chamadores, como pedido na subtask 1.6.
- `findPaymentsTotalFromPeriod` usa `COALESCE` + `mapWith(Number)` (SUM de integer retorna `bigint`/string no driver) — correto.
- Schema fiel à techspec (`date` para `closed_at`/`paid_at`, FK com `cascade`, índice em `invoice_id`), comentários claros em inglês e o `status` legado documentado como não mantido.
- Decisão de não rodar o `push` com `DROP COLUMN` de dados foi prudente e bem documentada.

## Próximo passo
Pode seguir para a Task 2.0. Os itens menores 2–4 são ajustes rápidos e podem ser feitos agora ou junto com a primeira task que consumir as queries/erros; o item 1 (push pendente com drops de outro trabalho) deve ser resolvido pelo usuário fora desta feature.
