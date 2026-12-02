# Review — Task 3.0 Web: lista e cadastro

> Task: `tasks/prd-despesa-fixa-fora-cartao/3_task.md`

## Veredito
**APROVADO COM OBSERVAÇÕES**

## Resumo
A feature `web/src/features/fixed-expenses/` (api com parse zod, hooks TanStack Query, `lib/schedule.ts`), a rota `/_app/fixed-expenses/` com Suspense/ErrorBoundary/Empty, o dialog de cadastro (RHF + zod) e o item "Despesas fixas" no menu lateral estão implementados e seguem bem os padrões do projeto. Há um desvio do RF-1: o dia de vencimento não é informado pelo usuário, é derivado da data da 1ª parcela.

## Verificação
- Typecheck (`npx tsc -b`): **OK nos arquivos da feature**. O comando global ainda falha em 3 arquivos fora do escopo (`credit-card/components/forms/update-purchase-form.tsx`, `credit-card/hooks/forms/use-update-purchase-form.ts`, `settings/components/subscriptions-card.tsx`). Os dois primeiros erros vêm de `PurchaseFormFieldsProps`, e `purchase-form-fields.tsx` está **modificado** no working tree por outra frente de trabalho. Não é desta task, mas precisa estar resolvido antes do merge da branch.
- Lint (`npx biome check`): **OK nos arquivos da feature** (24 arquivos, 0 diagnósticos). O `biome check src` global acusa 118 erros pré-existentes, todos em arquivos fora da feature.
- Testes (`npx vitest run`): **OK, 27 passando** (5 arquivos), incluindo `lib/schedule.spec.ts`.

## Issues

### 🔴 Críticos
Nenhum.

### 🟠 Maiores
1. **RF-1 não atendido: o usuário não informa o dia de vencimento.** `hooks/use-create-fixed-expense-form.ts:38` usa `dueDay: values.firstDueDate.getDate()`. O PRD (RF-1) pede "dia de vencimento (1–31)" e "data da primeira parcela" como campos separados. Exemplo que falha: um financiamento que vence no dia 31 e cuja 1ª parcela caiu em 28/02. Salva `dueDay=28`, e todas as parcelas seguintes ficam no dia 28 em vez de 31 (que é justamente o caso do RF-3). Como dia, quantidade e início não podem ser editados depois (RF-9), não há como corrigir sem recriar a despesa.
   Correção sugerida: adicionar o campo `dueDay` ao schema do form, pré-preenchido com o dia da data escolhida:
   ```ts
   dueDay: z.number({ error: 'Informe o dia' }).int().min(1, 'Dia inválido').max(31, 'Dia inválido'),
   ```
   Depois, usar `values.dueDay` no submit e no `LastInstallmentHint` (`lastInstallmentDate(firstDueDate, dueDay, count)`). Se derivar o dia for uma decisão de produto consciente, registre-a no PRD/techspec.

### 🟡 Menores
1. **Número mágico 480** repetido em `create-fixed-expense-dialog.tsx:40` e `:171` e em `use-create-fixed-expense-form.ts:16`. Extraia para `MAX_INSTALLMENTS` (em `lib/schedule.ts`, por exemplo) e reutilize.
2. **Fallback que mascara erro**: `use-create-fixed-expense-form.ts:41` faz `formatValueToCents(values.amount) ?? 0`. O refine já garante o valor, então use `.transform` no schema para receber centavos já tipados como `number`, sem `?? 0`.
3. **`EstimatedBadge` exportado de `fixed-expense-summary-card.tsx:11`** e importado pelo cronograma e pelo card do membro. Mova-o para um arquivo próprio (`components/estimated-badge.tsx`) para não acoplar os outros componentes ao summary card.
4. **Nome do arquivo diverge da techspec/task**: a task pede `lib/schedule-preview.ts`, o arquivo criado é `lib/schedule.ts`. O nome atual está bom (o arquivo tem mais utilitários), mas ajuste a techspec para manter o contrato coerente.
5. **Emoji na UI** em `fixed-expense-summary-card.tsx:93` ("Todas as parcelas pagas 🎉"). Leitores de tela leem "party popper". Envolva em `<span aria-hidden="true">` ou remova.
6. **`tasks.md`** ainda tem 3.0 como `[ ]`, e as subtarefas de `3_task.md` estão desmarcadas. Marque após a aprovação.

### 🟢 Positivos
- Respostas da API validadas com zod (`api/schemas.ts`) e tipos derivados por `z.infer`. Sem `any`.
- Query keys centralizadas em `fixedExpensesKeys` e invalidação por prefixo (`['fixed-expenses']`), como define a techspec.
- `FixedExpensesBoundary` reutilizável (Suspense + `QueryErrorResetBoundary` + retry) e skeletons com `role="status"`. Os estados de loading, erro e vazio estão todos tratados.
- `toIsoDate`/`formatIsoDate` evitam o deslocamento de fuso de `toISOString`/`new Date('YYYY-MM-DD')`, e há teste para isso.
- `HiddenValue` aplicado em todos os valores monetários, labels associados (`htmlFor`), `aria-invalid` nos campos.
- `asChild` usado em `DialogTrigger`/`PopoverTrigger`/`DialogClose`. É o certo aqui, porque `components/ui/dialog.tsx`, `popover` e `button` ainda são Radix na prática.
- Popover + Calendar montados no dialog em vez de usar `ui/date-picker.tsx`, que é só um demo sem props. Foi a escolha certa.

## Próximo passo
Resolver o Maior 1 (campo de dia de vencimento) ou registrar a decisão no PRD. Os menores podem ir junto ou no review final da branch. Antes do merge, a branch precisa passar no `npx tsc -b` global (erros de outra frente, ver Verificação).
