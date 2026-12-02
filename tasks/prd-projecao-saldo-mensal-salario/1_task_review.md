# Review — Task 1.0 Schema de renda + domínio da projeção

> Task: `tasks/prd-projecao-saldo-mensal-salario/1_task.md`

## Veredito
**APROVADO**

## Resumo
A task criou as quatro tabelas de renda (`income_settings`, `salaries`, `income_deductions`, `extra_incomes` + enum `extra_income_kind`), exportadas em `schema/index.ts` e aplicadas com `drizzle-kit push`, e as funções puras `monthSequence`, `netSalaryFor` e `buildProjection`, com 8 testes. O modelo de dados e o domínio seguem a Techspec à risca; não há críticos nem maiores.

## Verificação
- Typecheck (`npx tsc --noEmit` em `api/`): OK
- Lint (`npx biome check src/modules/income src/db/schema/income.ts`): OK
- Testes (`npx vitest run` em `api/`): OK, 136/136 (17 arquivos), incluindo `domain/projection.spec.ts`
- Schema: aplicado via `drizzle-kit push`, conforme o executor informou (não reexecutado nesta review)

## Issues

### 🔴 Críticos
Nenhum.

### 🟠 Maiores
Nenhum.

### 🟡 Menores
1. **`netSalaryFor` pode retornar valor negativo** (`api/src/modules/income/domain/projection.ts:65`). Se a soma dos descontos passar do bruto, a renda líquida fica negativa, e não há teste para isso. A DTO impede valores ≤ 0, mas não impede descontos maiores que o salário. Não é bug, porque o resultado continua aritmeticamente correto. Sugestão: cobrir com um teste que documente o comportamento esperado (manter o negativo ou limitar a 0), para que a UI da task 4.0 saiba o que exibir.
2. **Descontos sem vigência**: `deductionsTotal` vale para todos os meses, inclusive meses anteriores à criação do desconto. Isso está de acordo com o RF-1 (que não fala em vigência de descontos), mas vale registrar na Techspec como limitação conhecida.
3. **Ordenação dentro de `netSalaryFor`** (`projection.ts:57-63`): `filter + sort` roda para cada um dos 12 meses. Com poucas versões de salário o custo é desprezível. Se quiser, troque por um `reduce` que guarda a maior vigência `<= target`, o que evita o sort e a cópia:
   ```ts
   const effective = salaries.reduce<SalaryVersion | undefined>((best, s) => {
     const idx = monthIndex({ month: s.effectiveMonth, year: s.effectiveYear })
     if (idx > target) return best
     if (!best) return s
     return idx > monthIndex({ month: best.effectiveMonth, year: best.effectiveYear }) ? s : best
   }, undefined)
   ```
4. **Domínio importa o tipo de `@/db/schema`** (`projection.ts:1`, `ExtraIncomeKind`). Isso acopla o domínio puro ao schema Drizzle. Outros módulos (`cards`) já fazem o mesmo, então é consistente com o repositório; fica como observação.

### 🟢 Positivos
- O schema está fiel à Techspec: `salaries` com `uniqueIndex(user_id, effective_year, effective_month)`, que viabiliza o upsert por vigência (RF-2); `income_settings.member_id` com `onDelete: 'set null'`; cascade por usuário em tudo; índice `(user_id, year, month)` em `extra_incomes`. Valores em centavos (`integer`).
- `buildProjection` é pura, determinística e calcula os dois cenários (RF-12) e os acumulados a partir de 0 (RF-10) numa única passada. `hasEstimated` (RF-9) é derivado das parcelas fixas.
- `monthSequence` usa índice absoluto (`year * 12 + month`), o que torna a virada de ano trivial e correta.
- Os testes cobrem a virada de ano, a vigência (mudança no meio e ausência de salário), os dois cenários, o acumulado, o estimado, dados fora do período e o caso real do PRD (líquido 770126; 13º 385063 melhora o resultado exatamente nesse valor).
- Comentários curtos explicam o porquê (`// 0-11`, a vigência), sem ruído.

## Próximo passo
Aprovado. Seguir para a revisão da task 2.0 / tasks web. Os menores são opcionais. O item 1 merece uma decisão antes da UI da task 4.0.
