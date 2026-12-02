# Review — Task 4.0 API: pagamentos parciais e limite líquido

> Task: `tasks/prd-fatura-fechamento-pagamento-parcial/4_task.md`

## Veredito
**APROVADO COM OBSERVAÇÕES**

## Resumo
A task entrega o CRUD de pagamentos parciais na fatura aberta, com o servidor escolhendo a fatura e as validações RF-9, RF-12 e RF-14. Também entrega o `GET /invoice` com `payments`/`paymentsTotal`/`netTotal`, o limite líquido nos dois pontos de checagem, o `currentInvoice` em `GET /api/cards` e o snapshot da IA com o valor "pago antecipado". O exemplo do PRD (4.200 − 1.200 = 3.000, com limite reduzido em 1.200) está coberto em unit e foi validado em integração real. Não há bloqueios. Um ponto maior merece correção antes da web (Task 6/7): o `netTotal` pode ficar negativo quando o bruto cai depois do pagamento.

## Verificação
- Typecheck (`npx tsc --noEmit -p .` em `api/`): OK
- Lint (`npx biome check` nos arquivos tocados): OK. Há 6 warnings pré-existentes (`suppressions/unused` em `cards.repository.ts`), nenhum introduzido pela task.
- Testes (`npx vitest run` em `api/`): OK, 274/274 passando em 31 arquivos.
- Integração real no Postgres com rollback (script em scratchpad, relatado pelo implementador): compra 4.200 → pagamento 1.200 → bruto 4.200, pago 1.200, líquido 3.000 e limite usado 3.000. Também passaram: nova compra no limite liberado, rejeição acima do restante, editar e excluir, e `currentInvoice` `open`.
- Web: não se aplica (task só de API).

## Avaliação das decisões

1. **Desconto do limite movido do repo para os use-cases** (`get-total-amount-used.use-case.ts:15-22`, `create-purchase.use-case.ts:69-74`). **Aceito.** O repo devolve dados brutos e o use-case aplica a regra, o que a torna testável sem banco (`get-cards.use-case.spec.ts`, `create-purchase.use-case.spec.ts:109`). Isso é mais coerente com a arquitetura do que regra de negócio dentro de query. Há dois efeitos colaterais: a fórmula `Math.max(0, used − paid)` ficou duplicada em dois módulos (ver Menor 1), e a techspec (`§ Alterações em módulos existentes`, linhas 79 e 86) ainda descreve o desconto no repositório. Atualize a techspec.
2. **`currentInvoice` usa o período-alvo (`resolveTargetPeriod`) e não a fatura aberta.** **Correto e alinhado à techspec** (linha 159: "período `resolveTargetPeriod`"). É a fatura que o usuário ainda vai pagar: quando a fatura C está fechada e ainda não venceu, o overview mostra "Fechada". Mostrar a aberta (C+1) esconderia isso. Isso também casa com o período usado pelo limite.
3. **Pagamento sempre na fatura aberta; update/delete só se a fatura do pagamento ainda for a aberta (409).** **Correto** (techspec linhas 58 e 75). A comparação `samePeriod(payment, resolveOpenInvoice(...))` cobre os dois casos de fatura "não aberta": fechada manualmente (testado em delete) e fechada pela regra ou passada (testado em update com `month: 10`).

## Issues

### 🔴 Críticos
Nenhum.

### 🟠 Maiores

1. **`netTotal` (e "a pagar" da IA) pode ficar negativo.** `get-invoice.use-case.ts:79` calcula `netTotal: grossTotal - paymentsTotal`, e `chat.use-case.ts:194` faz `t.total - t.paidInAdvance`. O RF-12 só garante a soma ≤ bruto **no momento do registro**. Depois disso, o bruto pode cair: o usuário pode excluir uma compra ou membro, e o mais provável é **fechar manualmente** a fatura em que pagou, o que move as compras da janela para C+1. Exemplo: bruto 4.200 com pagamento de 4.000; fechar move 1.000 → bruto 3.200 e `netTotal` −800. O status fica `paid` (correto), mas a web vai exibir "A pagar −R$ 800,00" e o assistente vai ler um valor negativo. O limite não é afetado, porque `findPaymentsTotalFromPeriod` soma de C em diante e o `max(0, …)` protege. Correção sugerida: limite o líquido no domínio e, se quiser, exponha o excedente:
   ```ts
   // get-invoice.use-case.ts
   netTotal: Math.max(0, grossTotal - paymentsTotal),
   ```
   ```ts
   // chat.use-case.ts
   `a pagar ${fmt(Math.max(0, t.total - t.paidInAdvance))}`
   ```
   Adicione um teste em `invoice-payments.spec.ts` com `findGrossTotal` < soma dos pagamentos. Registre também na techspec como o excedente deve aparecer (só limitar a zero ou mostrar "crédito").

2. **Teste de "valor ≤ 0 rejeitado" faltando (subtarefa 4.6).** A regra existe só no Zod (`invoices.dto.ts:22,28`: `int().positive()`), e nenhum teste a exercita. A mesma lacuna vale para o mapeamento HTTP (400/404/409) de `handleInvoiceError`, que a 4.6 cita ("→ 409", "→ 404"). Hoje só se testa que o use-case lança a classe certa. Uma forma barata de cobrir é testar o DTO e o mapper diretamente:
   ```ts
   expect(createInvoicePaymentDto.safeParse({ amount: 0, paidAt: '2026-12-01' }).success).toBe(false)
   expect(createInvoicePaymentDto.safeParse({ amount: -1, paidAt: '2026-12-01' }).success).toBe(false)
   expect(updateInvoicePaymentDto.safeParse({}).success).toBe(false)
   ```
   Para o mapper, use um `reply` fake (`{ status: vi.fn().mockReturnThis(), send: vi.fn() }`) e verifique 400 para `PaymentExceedsInvoiceTotalError`/`InvalidPaymentDateError`, 404 para `InvoicePaymentNotFoundError` e 409 para `InvoiceNotOpenError`.

### 🟡 Menores

1. **Fórmula do limite líquido duplicada.** `Math.max(0, used − paid)` aparece em `get-total-amount-used.use-case.ts:22` e em `create-purchase.use-case.ts:74`, em módulos diferentes. Se a regra mudar (por exemplo, para descontar só a parte "purchase" de um pagamento), as duas cópias podem divergir. Sugestão: crie uma função pura compartilhada, por exemplo em `utils/net-limit-used.ts`:
   ```ts
   /** Partial payments free card limit right away (RF-11); never below zero. */
   export const netLimitUsed = (used: number, paidInAdvance: number) =>
     Math.max(0, used - paidInAdvance)
   ```
2. **`canAddPayment` fica `true` com a fatura já quitada por pagamentos** (`get-invoice.use-case.ts:83`). O servidor rejeita qualquer valor (disponível = 0), mas a web exibiria "Pagar parte da fatura" para uma ação que sempre falha. Sugestão: `canAddPayment: isOpenInvoice && grossTotal > paymentsTotal`. Isso também cobre a fatura aberta sem compras (bruto 0), um caso extremo do PRD.
3. **`paidAt` aceita datas inválidas no calendário.** O regex em `invoices.dto.ts:16` aceita `2026-02-31`, que chega ao Postgres e vira 500. Com Zod 4 (o projeto está em `^4.3.6`), use `z.iso.date()`, que valida a data de verdade e devolve 400.
4. **Corrida check-then-insert no create/update.** A soma é validada (`create-invoice-payment.use-case.ts:34-38`) fora da transação de `createPayment`, então dois POSTs simultâneos podem ultrapassar o bruto. O risco é baixo (um único titular, duplo clique), e a web vai desabilitar o botão durante a mutation. Se quiser fechar a brecha, faça a validação dentro da transação com `SELECT ... FOR UPDATE` na linha de `invoices`.
5. **`updatePayment`/`deletePayment` no repo filtram só por `paymentId`** (`invoices.repository.ts:174-195`). A posse é garantida antes por `findPayment(cardId, paymentId)`, então não é bug. Incluir o escopo do cartão na própria query (subselect de `invoices.card_id`) daria defesa em profundidade, no mesmo padrão de `findCard(id, userId)`.
6. **`getCardTotals` agrupa e casa pagamentos por `cards.name`** (`chat-snapshot.repository.ts:145-159`). Dois cartões com o mesmo nome somam os totais e os pagamentos. O agrupamento por nome é pré-existente, mas o `Map` por nome foi introduzido agora. Agrupar por `cards.id` (mantendo o nome no select) é mais robusto.
7. **Testes de `GetTotalAmountUsedUseCase` dentro de `get-cards.use-case.spec.ts`.** Funciona, mas foge da convenção de um spec por use-case. Mova-os para `get-total-amount-used/get-total-amount-used.use-case.spec.ts`.
8. **`GET /api/cards` faz 3 queries por cartão** (`findInvoiceSnapshot`: invoice, bruto e pagamentos). A techspec aceitou esse custo ("poucos cartões"), e as três rodam em paralelo. Fica registrado caso a lista cresça.
9. **Fora do escopo, confirmar se é intencional:** `chat.use-case.ts:82` trocou o modelo de `llama-3.3-70b-versatile` para `openai/gpt-oss-120b`. A troca não tem relação com a Task 4.0. Se veio de outro trabalho no mesmo working tree, separe no commit.

### 🟢 Positivos
- **Regras em funções puras de domínio** (`domain/payments.ts`): `assertPaymentDate` e `assertWithinInvoiceTotal` são pequenas e reaproveitadas no create e no update. O update exclui o próprio pagamento da soma (`others = payments.filter(p => p.id !== paymentId)`), o que está coberto no limite exato (320.000 aceito, 320.001 rejeitado).
- **O servidor decide a fatura-alvo.** O cliente não manda mês, o que elimina pagamento em fatura fechada por construção. O teste "targets the invoice after a manually closed one" prova a integração com `resolveInvoiceCompetence`.
- **Ownership em duas camadas:** `findCard(cardId, userId)` e depois `findPayment(cardId, paymentId)`. Um pagamento de outro cartão ou usuário vira 404 sem vazar a existência do registro.
- **`createPayment` em transação com `getOrCreateInvoice`**, o que cobre a fatura aberta que ainda não tem linha em `invoices`.
- **`findInvoicePaymentsTotal` e `findPaymentsTotalFromPeriod` em `db/queries/invoices.ts`**, compartilhados por cards, purchases e invoices. O "pago" não diverge entre módulos.
- **`handleInvoiceError` estendido com `BAD_REQUESTS`** sem duplicar `try/catch`. Os logs `invoice payment created|updated|deleted` levam `cardId`/`paymentId`/`amount` sem dados pessoais (`§ Observabilidade`).
- **Mensagem de erro útil:** `PaymentExceedsInvoiceTotalError` informa o disponível em BRL pt-BR, que a web pode mostrar direto no toast.
- **`computeInvoiceStatus` reutilizado em `GetCardsUseCase`.** O status do overview e o do detalhe vêm da mesma função, o que garante consistência (RF-17/RF-20). O cenário "paga por pagamentos" está coberto nos dois.
- **Testes com relógio fixo e o exemplo do PRD literal**, mais a validação de integração real com rollback, sem deixar resíduo no banco.
- **Route schemas completos** (`params` com `uuid`, `refine` exigindo `amount` ou `paidAt` no PATCH, `response` com 400/404/409) e `currentInvoiceSchema` no `GET /api/cards`.

## Próximo passo
Pode seguir para a próxima task. Antes da web consumir `netTotal` (Tasks 6/7), resolva o **Maior 1** (limitar `netTotal` e "a pagar" da IA a zero, com teste). Inclua o **Maior 2** (testes do DTO e do mapper HTTP) para fechar a 4.6. Atualize a techspec com a decisão de desconto do limite no use-case. Dos menores, o 2 (`canAddPayment` com fatura quitada) e o 3 (`z.iso.date()`) são baratos e evitam bugs visíveis na web.
