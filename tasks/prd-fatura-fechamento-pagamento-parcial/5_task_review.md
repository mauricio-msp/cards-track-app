# Review — Task 5.0 API: projeção com pagamentos parciais

> Task: `tasks/prd-fatura-fechamento-pagamento-parcial/5_task.md`

## Veredito
**APROVADO COM OBSERVAÇÕES**

## Resumo
A projeção passa a mostrar cada pagamento parcial como saída na data em que foi pago (`Pagamento antecipado — <cartão>`) e a fatura líquida no vencimento. A lógica fica numa função pura de domínio (`allocateInvoicePayments`), com testes. Sem pagamentos, o fluxo continua idêntico ao anterior. Não há problema crítico nem maior. As observações tratam da techspec, que ainda descreve o desenho antigo, e de dois casos de borda sem teste.

## Verificação
- Typecheck (`npx tsc --noEmit`, api): OK
- Lint (`npx biome check src/modules/income`): OK, 24 arquivos
- Testes (`npx vitest run`, api): OK, 302/302 passando (34 arquivos)
- Integração real no Postgres com rollback (rodada pelo implementador): compra de 4.200 e pagamento de 1.200 em 02/12 geram, na projeção de dezembro, "Pagamento antecipado — zz-it" de 1.200 em 02/12 e "zz-it" de 3.000 em 20/12. Nada ficou persistido.

## Avaliação da decisão principal (alocação dos pagamentos na cota do membro)

**Concordo com a decisão.** A projeção sempre modelou só a cota do membro "eu" (`sumCardInstallmentsByMonth` filtra por `memberId`). Já o pagamento parcial vale para a fatura inteira, e o RF-15 diz que ele não altera o rateio. Abater o pagamento bruto da cota produziria uma fatura negativa e contaria em dobro a parte dos outros membros. A abordagem implementada:

- aloca os pagamentos à cota do mais antigo para o mais novo, cada um limitado ao que resta da cota;
- mantém a soma do mês igual ao bruto da cota (critério 5.4);
- descarta o excedente, que pagou a parte de outros membros. Isso é coerente com o modelo atual, que também não conta no vencimento o que o titular paga pelos outros;
- remove da lista a fatura quitada pelos pagamentos (não aparece uma conta de R$ 0);
- leva os pagamentos de data ≤ `balanceDate` à regra `upcoming` já existente. Eles já estão no saldo inicial, e a fatura continua líquida no vencimento. É o comportamento correto: o dinheiro já saiu da conta.

Fazer a alocação no domínio, em vez do "LEFT JOIN agregado" que a techspec previa, também é melhor: a regra fica testável sem banco e a query não precisa conhecer a cota.

**A techspec deve registrar esse refinamento**, conforme o primeiro item de Maiores.

## Issues

### 🔴 Críticos
Nenhum.

### 🟠 Maiores
- **A techspec está desatualizada em relação ao que foi implementado.** O trecho em `techspec.md:89` ("`CardBill` do mês fica líquido (bruto − pagamentos daquela fatura)… `LEFT JOIN` agregado") e a linha "Projeção | Bill líquido + eventos" da Análise de Impacto (`techspec.md:199`) não descrevem a regra que vale de fato. Quem ler a spec depois (QA, review da branch, delivery doc) vai esperar "bruto − todos os pagamentos" e pode classificar como bug um pagamento que aparece menor que o valor registrado. Para resolver, acrescente ao item `income` uma nota como esta:
  > Pagamentos são alocados à **cota do membro da projeção** (mais antigo primeiro, limitados ao restante da cota) por `allocateInvoicePayments` (domínio puro). O excedente sobre a cota (que quitou a parte de outros membros — RF-15) não entra na projeção; a soma do mês continua igual ao bruto da cota. A fatura quitada pelos pagamentos sai da lista. Pagamentos com data ≤ `balanceDate` já estão no saldo inicial (filtro `upcoming`).

  Isso é documentação e não bloqueia o código.

### 🟡 Menores
- **Falta teste para o pagamento já refletido no saldo** (`cashflow.spec.ts`). Esse é o caso de borda mais sensível da decisão: um pagamento com `paidAt ≤ balanceDate` some dos eventos, mas a fatura continua líquida. O comportamento vem do `upcoming`, que já tem testes, mas a combinação dos dois não tem. Sugestão de teste:
  ```ts
  it('drops a payment already reflected in the opening balance but keeps the bill net', () => {
    const { cardBills, cardPayments } = allocateInvoicePayments(
      [{ ...dec, amount: 420000 }],
      [pay('p1', 120000, '2026-11-30')],
    )
    const [m] = buildCashflow({ ...base, balanceDate: '2026-12-01', cardBills, cardPayments })
    expect(m.bills.map(b => [b.id, b.amount])).toEqual([['card-nu-2026-11', 300000]])
  })
  ```
- **Falta teste para um pagamento feito num mês anterior ao do vencimento**, por exemplo um pagamento em 25/11 de uma fatura com vencimento em 10/12, que é o caso comum quando o fechamento cai no início do mês. O evento deve aparecer em novembro e a fatura líquida em dezembro. O código já trata isso, porque `inMonth` usa a data do pagamento e não a competência, mas o caso merece um teste de regressão.
- **Regra de desempate do `sort`** (`domain/cashflow.ts:136-138`): a ordenação por `paidAt` com desempate por `id` é determinística, o que é bom. Como os ids são uuidv7, ordenar por `id` sozinho já seguiria a ordem de criação. Não precisa mudar; fica só como contexto.
- **Ordenação feita duas vezes** (`infra/income.repository.ts:279`): o repositório já devolve os pagamentos ordenados por `paidAt` (`orderBy(asc(invoicePayments.paidAt))`) e o domínio ordena de novo. É inofensivo, e manter a ordenação no domínio é o certo, porque a função pura não deve depender da ordem do repositório. Se quiser, remova o `orderBy` da query.
- **Não há teste de repositório para `listInvoicePayments`.** O projeto não tem setup de banco nos testes, e a query foi validada pela integração manual com rollback. Isso basta para esta task.
- **Dependência com o web:** o techspec diz que as mutations de pagamento invalidam a key da projeção. Como isso é das tasks de web, confirme lá. Sem a invalidação, a projeção aberta em outra aba fica desatualizada até o refetch.

### 🟢 Positivos
- `allocateInvoicePayments` é uma função pura e pequena, com um JSDoc claro que explica o porquê (cota, excedente, fatura quitada) e não só o quê.
- Não há regressão: com `payments.length === 0` a função devolve as mesmas referências, e `cardPayments` é opcional no `buildCashflow`. Os testes cobrem os dois pontos.
- O id `card-payment-<id>` é estável e não colide com `card-<cardId>-<y>-<m>`.
- Os pagamentos só são buscados quando existe membro da projeção, o que evita uma query inútil e segue o padrão do `Promise.all` existente.
- A query filtra por `cards.ownerUserId`, mantendo o isolamento por usuário. Ela usa o mesmo `periodIndex`/`between` de `sumCardInstallmentsByMonth`, então as janelas batem.
- Os testes cobrem o critério 5.4 de forma literal: 4.200 − 1.200, a soma do mês igual ao bruto, e o resultado sem pagamentos idêntico ao anterior. Também cobrem o limite da cota com ordem cronológica e o filtro por cartão e competência.
- A integração real no Postgres com rollback dá confiança na query sem sujar o banco.

## Próximo passo
Atualizar a techspec com a nota da alocação por cota (primeiro item de Maiores). Os dois testes de borda são opcionais e recomendados. Depois disso, seguir para a próxima task.
