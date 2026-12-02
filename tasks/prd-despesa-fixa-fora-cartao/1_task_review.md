# Review — Task 1.0 Schema e regras de domínio

> Task: `tasks/prd-despesa-fixa-fora-cartao/1_task.md`

## Veredito
**APROVADO COM OBSERVAÇÕES**

## Resumo
A task entregou as tabelas `fixed_expenses` / `fixed_expense_installments` conforme o § Modelo de Dados da techspec e as funções puras `buildSchedule`, `propagateEstimate` e `summarize`, com 8 testes cobrindo o caso real do PRD. O código é limpo, tipado e sem `any`. Restam duas observações maiores: os arquivos não passam no Biome, e `propagateEstimate` não trata bem o caso extremo do PRD de "confirmação fora de ordem".

## Verificação
- Typecheck (`npx tsc --noEmit` em `api/`): OK
- Lint (`npx biome check` nos arquivos da task): FALHOU — 4 erros, todos corrigíveis automaticamente (formatação e ordenação de exports). Ver Maiores #1.
- Testes (`npx vitest run src/modules/fixed-expenses`): OK — 8 passando
- `drizzle-kit push`: informado como aplicado. O estado do banco não foi verificado de forma independente nesta review.
- Web: não se aplica (a task não toca `web/`).

## Issues

### 🔴 Críticos
Nenhum.

### 🟠 Maiores

**1. Biome falha nos 3 arquivos da task**
- `api/src/db/schema/index.ts:11`: `export * from '@/db/schema/fixed-expenses'` foi adicionado no fim do arquivo. A regra `organizeImports` exige ordem alfabética, então ele deve ficar entre `cards` e `installments`.
- `api/src/modules/fixed-expenses/domain/schedule.ts:75`: o objeto literal de `nextInstallment` ocupa uma única linha e passa da largura máxima. O formatter quer quebrá-lo em várias linhas.
- `api/src/modules/fixed-expenses/domain/schedule.spec.ts:2`: o import nomeado não está ordenado (`type ScheduleInstallment` precisa vir na ordem esperada pelo Biome). Várias chamadas `buildSchedule({ ... })` também ficam em uma única linha longa (ex.: linhas 47, 52, 55, 60).
- Correção: `npx biome check --write src/db/schema/index.ts src/modules/fixed-expenses/domain` (em `api/`).

**2. `propagateEstimate` sobrescreve projeções além da próxima parcela confirmada (caso extremo do PRD "fora de ordem")**
- `api/src/modules/fixed-expenses/domain/schedule.ts:56-58`
- O PRD lista como caso extremo "dez/26 confirmado antes de nov/26", e o RF-8 define a estimativa como "último valor conhecido". Com a implementação atual:
  1. Confirmar a parcela 12 (dez) = X faz a 13 em diante passarem a estimar X.
  2. Depois, confirmar a parcela 11 (nov) = Y pula a 12 (confirmada) e faz a **13 em diante voltarem para Y**.
- O resultado é que as parcelas de jan/27 em diante passam a projetar o valor de nov, embora o valor conhecido mais recente seja o de dez. A implementação segue a regra literal da techspec ("todas com `number > confirmedNumber` e `isEstimated=true`"), mas contradiz a semântica do RF-8. O teste `updates only later estimated installments` (`schedule.spec.ts:66-80`) chega a validar esse comportamento: a parcela 3 confirmada (300) não impede que a 4 e a 5 recebam 150.
- Correção sugerida: interromper a propagação na primeira parcela confirmada após `confirmedNumber`. Registrar a decisão na techspec e incluir o caso como teste.

```ts
export function propagateEstimate(
  installments: Pick<ScheduleEntry, 'number' | 'amount' | 'isEstimated'>[],
  confirmedNumber: number,
  amount: number,
): { number: number; amount: number }[] {
  const later = installments
    .filter(i => i.number > confirmedNumber)
    .sort((a, b) => a.number - b.number)
  const stopAt = later.findIndex(i => !i.isEstimated)
  const window = stopAt === -1 ? later : later.slice(0, stopAt)
  return window.map(i => ({ number: i.number, amount }))
}
```

```ts
it('stops propagating at the next confirmed installment (out-of-order confirmation)', () => {
  const installments = [
    { number: 11, amount: 100, isEstimated: true },
    { number: 12, amount: 300, isEstimated: false },
    { number: 13, amount: 300, isEstimated: true },
  ]
  expect(propagateEstimate(installments, 11, 200)).toEqual([])
})
```

- Impacto: isso afeta o use case `update-fixed-expense-installment` (task seguinte). Vale corrigir antes que ele seja finalizado.

### 🟡 Menores

1. **`firstDueDate` e a parcela 1 podem divergir** (`schedule.ts:35-41`). O dia de `firstDueDate` é ignorado e só o `dueDay` vale. Com `firstDueDate = 2026-01-20` e `dueDay = 10`, a parcela 1 vence em `2026-01-10`, *antes* da "data da primeira parcela" informada e persistida em `fixed_expenses.first_due_date`. O comportamento segue a techspec, e o teste da linha 59 cobre o caso inverso (dia anterior). Sugestões: validar no DTO (task de HTTP) que o dia de `firstDueDate` = `min(dueDay, últimoDia)`, ou derivar `dueDay` de `firstDueDate`, ou documentar a regra explicitamente na techspec.
2. **Assinatura de `summarize` diverge da techspec** (`schedule.ts:62`). A techspec define `summarize(installments, today)`, mas a implementação não recebe `today`. A versão sem `today` é melhor (pura e sem parâmetro morto). Basta atualizar a techspec para refletir isso.
3. **Sem `CHECK` constraints no schema** (`fixed-expenses.ts:34-36, 54-56`): `due_day` entre 1 e 31, `installments_count >= 1` e `amount > 0` dependem só da validação Zod na rota. É opcional, já que o repo não usa `check()` em outras tabelas, mas daria defesa em profundidade a baixo custo.
4. **`buildSchedule` não protege a entrada** (`schedule.ts:33`): `installmentsCount` negativo gera `RangeError` em `Array.from`, e um `firstDueDate` malformado gera `NaN`. Aceitável por ser uma função de domínio atrás da validação Zod. Basta garantir que o DTO valide o formato `YYYY-MM-DD`.

### 🟢 Positivos
- O schema segue exatamente o § Modelo de Dados: PK `uuidv7`, FKs com `cascade` (RF-15), `uniqueIndex(fixed_expense_id, number)` e índices em `user_id`, `member_id` e `due_date`. Também segue o padrão das demais tabelas do repo.
- `date()` em modo string, combinado com aritmética em UTC (`Date.UTC`), evita bugs de fuso. A rolagem de ano e o ajuste de fim de mês, inclusive o 29/02 bissexto, estão corretos e testados.
- As funções de domínio são puras e pequenas, com nomes claros e tipos exportados (`ScheduleEntry`, `ScheduleInstallment`, `ScheduleSummary`). `summarize` não muta a entrada (`slice()` antes do `sort`).
- O teste do caso real reproduz fielmente o critério de aceite do PRD: 37 parcelas até 07/01/2029, 11 pagas, próxima = 12 em 07/12/2026 estimada em 208084, e saldo restante = 26 × 208084.
- Os comentários explicam o *porquê* (`isEstimated`, regra de ajuste do dia) sem ruído.

## Próximo passo
Rodar `npx biome check --write` nos arquivos da task (Maior #1) e decidir com o autor da techspec a semântica de propagação no caso fora de ordem (Maior #2). Se ela for ajustada, atualizar `propagateEstimate`, o teste `updates only later estimated installments` e a techspec antes de concluir a task do use case `update-fixed-expense-installment`. Os itens menores podem ser tratados na task de HTTP/DTO (validação de `firstDueDate` × `dueDay`).
