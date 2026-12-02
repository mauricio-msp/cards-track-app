# Review — Task 2.0 Módulo API income

> Task: `tasks/prd-projecao-saldo-mensal-salario/2_task.md`

## Veredito
**APROVADO COM OBSERVAÇÕES**

## Resumo
O módulo `api/src/modules/income/` entrega todos os endpoints da Techspec (renda, settings, salários, descontos, extras e projeção), com posse por `userId` em todas as escritas e leituras, validação Zod com mensagens em PT-BR e registro em `app.ts`. A consulta de cartões replica fielmente os joins da aba do membro, e o smoke real confirmou dez/2026. Não há críticos. O desvio consciente (CRUD agrupado em um use case e um controller com `run()`) é aceitável, mas precisa ser registrado na Techspec. Há alguns menores.

## Verificação
- Typecheck (`npx tsc --noEmit` em `api/`): OK
- Lint (`npx biome check src/modules/income`): OK, 16 arquivos sem erros.
  - `npx biome check src/app.ts` acusa só formatação de fim de linha (CRLF). A causa é `core.autocrlf=true` no checkout local: o `HEAD` está em LF e outros arquivos intocados, como `modules/cards/index.ts`, têm o mesmo sintoma. Não é atribuível à task.
- Testes (`npx vitest run` em `api/`): OK, 136/136 (17 arquivos), incluindo `use-cases.spec.ts` (11) e `routes.spec.ts` (7).

## Avaliação do desvio de padrão (use case e controller agrupados)

**Veredito: aceitável, com condições.**

A favor:
- As oito ações de CRUD são passagens triviais para o repositório (`create*`/`upsert*` repassam; `update*`/`delete*` só convertem `false` em `IncomeRecordNotFoundError`). Um arquivo por ação geraria cerca de 16 arquivos quase vazios (8 use cases + 8 controllers) sem nenhuma regra a isolar.
- O `run()` centraliza o mapeamento de erros, que no módulo irmão `fixed-expenses` já foi extraído para `handle-fixed-expense-error.ts`. O agrupamento só leva essa ideia um passo adiante.
- Os use cases com regra de verdade (`GetIncome`, `UpdateIncomeSettings`, `GetProjection`) continuaram separados.

Contra / condições:
1. **Diverge da Techspec**, que lista `upsert-salary/`, `delete-salary/`, `create-/update-/delete-deduction/` etc. Registre o desvio e o motivo na Techspec (seção "Desenho dos Componentes"), para o `execute-review` não apontá-lo como não conformidade.
2. **Regra de corte**: no dia em que uma ação de CRUD ganhar regra própria (ex.: impedir excluir a única versão de salário, validar extra duplicado de 13º), ela sai para um use case próprio. Vale um comentário de uma linha no topo do `ManageIncomeRecordsUseCase`.
3. Os efeitos colaterais do `run()` genérico estão nos menores 1 e 2 abaixo.

## Issues

### 🔴 Críticos
Nenhum.

### 🟠 Maiores
Nenhum bloqueante. O registro do desvio na Techspec (condição 1 acima) deve ser feito antes do review final da branch.

### 🟡 Menores
1. **O `run<T>()` perde a checagem de tipo da resposta contra o schema da rota** (`api/src/modules/income/http/controllers/income.controller.ts:27-34`). Como `reply` chega como `FastifyReply` genérico, o `send(result ?? …)` aceita qualquer coisa. Uma divergência entre o retorno do use case e o `response` Zod só aparece em runtime, como erro de serialização (500). Hoje os tipos batem: `ProjectionView` e `IncomeView` vêm do próprio `z.infer`. Mesmo assim, a proteção do type provider se perdeu. Sugestão: tipar o retorno pelo DTO, por exemplo exigindo que cada use case retorne o `z.infer` do schema de resposta (já é o caso de `GetIncome` e `GetProjection`), ou aceitar `reply` com o generic da rota.
2. **Mensagem de sucesso genérica `{ message: 'OK' }`** (`income.controller.ts:34`). O módulo irmão responde `'Despesa fixa excluída'` etc. Se a UI exibir a `message` do servidor em toast, aparecerá "OK". Sugestão: aceitar `successMessage` opcional nas opções do `run()`, ou garantir que a web 3.0 use mensagens próprias.
3. **Texto de erro com "(a)"** (`api/src/modules/income/domain/errors/income.errors.ts:10`). Gera "Salário não encontrado(a)", "Renda extra não encontrado(a)". A mensagem vai direto ao usuário (404). Sugestão:
   ```ts
   const NOT_FOUND_MESSAGES = {
     salary: 'Salário não encontrado',
     deduction: 'Desconto não encontrado',
     extra: 'Renda extra não encontrada',
   } as const
   export class IncomeRecordNotFoundError extends Error {
     constructor(what: keyof typeof NOT_FOUND_MESSAGES) {
       super(NOT_FOUND_MESSAGES[what])
       this.name = 'IncomeRecordNotFoundError'
     }
   }
   ```
4. **`?month=` vazio vira janeiro** (`api/src/modules/income/http/dto/income.dto.ts:58-59`). `z.coerce.number()` converte `''` em `0`, então `?month=&year=2027` passa como janeiro em vez de cair no padrão. O caso é raro (o web montará a query), mas dá para tratar com `z.preprocess(v => (v === '' ? undefined : v), …)` ou com um teste que documente o comportamento.
5. **`GET /api/income` não distingue membro configurado de fallback** (`get-income.use-case.ts:17`). `settings.memberId` devolve o titular resolvido mesmo sem configuração salva. A web 3.0 não consegue mostrar "Titular (padrão)" nem saber se há algo persistido. Sugestão opcional: incluir `isDefault: boolean` na resposta.
6. **Filtro de período não sargable** (`api/src/modules/income/infra/income.repository.ts:197,229`). `invoices.year * 12 + invoices.month BETWEEN …` impede o uso de índice em `invoices`. Com o filtro `cards.ownerUserId` antes, o volume por usuário é pequeno, então não é problema hoje. Se o log de slow query apontar, troque por `(year, month)` em tupla: `sql\`(${invoices.year}, ${invoices.month}) BETWEEN (${from.year}, ${from.month}) AND (${to.year}, ${to.month})\``.
7. **A interface do repositório importa tipos de `http/dto`** (`income.repository.interface.ts:7-13`). O domínio depende da camada HTTP. É consistente com os módulos existentes, então fica só como registro.
8. **Lacunas de teste (opcionais)**:
   - `GetProjectionUseCase` com só `month` informado (o ano cai no corrente) e com período que cruza fevereiro (o `lastDay` do `toDate`).
   - `listFixedExpenseInstallments` converte `due_date` para `month` 0-based via `split`. A conversão está correta, mas só o smoke a cobre. Um teste unitário do mapeamento, extraído numa função pura, blindaria regressões.
   - `sumCardInstallmentsByMonth` não tem teste automatizado (só o smoke real). Isso é aceitável dado o padrão do repositório (sem testes de integração com banco), mas a equivalência com `findPurchasesGroupedByCard` agora depende de manutenção manual dos dois lugares. Sugestão: adicionar em `members.repository.ts`, junto da query original, um comentário apontando para `income.repository.ts`, para que uma mudança de regra lá seja replicada aqui.

### 🟢 Positivos
- **Posse por usuário consistente**: todo `update`/`delete` filtra por `id AND user_id` e retorna `boolean`. Isso transforma "não encontrado" e "de outro usuário" no mesmo 404, sem vazar existência. `UpdateIncomeSettings` valida que o membro é do usuário e está ativo. As despesas fixas filtram também por `fixedExpenses.userId`. Nenhuma rota pública expõe renda (PRD, restrição de dados sensíveis).
- **Paridade com a aba do membro**: `sumCardInstallmentsByMonth` replica exatamente os joins de `findPurchasesGroupedByCard` (`number >= startInstallment`, `<= COALESCE(endInstallment, installmentsCount)`, `cards.ownerUserId`), e o `mapGroupedRows` original também soma `installments.amount` sem filtrar `paidAt`/`anticipatedAt`. A soma é equivalente, o que o smoke de dez/2026 confirmou. O comentário na linha 199 deixa a intenção explícita.
- **Resolução de "meu membro"** extraída em `resolve-projection-member.ts` e reutilizada por `GetIncome` e `GetProjection`, com fallback configurado → titular ativo → `null`. Cobre membro excluído (soft delete) e `set null` do FK. Testada nos três ramos.
- **`GetProjectionUseCase` com relógio injetável** (`now: () => Date`), o que permite testes determinísticos. `PROJECTION_MONTHS` nomeado, sem número mágico. As consultas independentes rodam em `Promise.all`, sem waterfall.
- **Upsert de salário por vigência** via `onConflictDoUpdate` no índice único, retornando o `id` existente (RF-2).
- **DTOs bem construídos**: helpers reutilizáveis (`amountInCents`, `month`, `year`, `name`), `refine` contra PATCH vazio, enum derivado de `extraIncomeKind.enumValues` (uma fonte de verdade) e `schemaErrorFormatter` alinhado ao módulo `fixed-expenses`. O `routes.spec.ts` valida as mensagens PT-BR de verdade via `app.inject`.
- Sem `any`. O único cast (`as unknown as ConstructorParameters<…>`) está restrito ao teste de rotas.

## Próximo passo
Pode seguir para as tasks web (3.0 e 4.0). Antes do `execute-review` da branch:
1. Registrar na Techspec o agrupamento `ManageIncomeRecordsUseCase` / `IncomeController.run()` e a regra de corte.
2. Recomendado: corrigir o menor 3 (texto "(a)", que o usuário vê) e decidir o menor 2 (mensagem "OK") em conjunto com a task 3.0.
Os demais menores são opcionais.
