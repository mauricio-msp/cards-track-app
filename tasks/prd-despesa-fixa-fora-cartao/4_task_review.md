# Review — Task 4.0 Web: cronograma da despesa

> Task: `tasks/prd-despesa-fixa-fora-cartao/4_task.md`

## Veredito
**APROVADO COM OBSERVAÇÕES**

## Resumo
A rota `/_app/fixed-expenses/$id` traz cabeçalho-resumo, tabela de parcelas (`Table` shadcn) com edição inline de valor, switch de pago/pendente com texto visível, "Marcar vencidas como pagas", edição de nome/membro e exclusão com `ActionAlertDialog`. A implementação está sólida. Ficam pontos menores de consistência de regra (vencida hoje) e de UX/a11y. A verificação manual do caso real (4.4) não tem evidência neste review.

## Verificação
- Typecheck (`npx tsc -b`): **OK nos arquivos da feature**. Os erros globais estão fora do escopo (ver `3_task_review.md`).
- Lint (`npx biome check`): **OK nos arquivos da feature**.
- Testes (`npx vitest run`): **OK, 27 passando**. `isOverdue` e `formatIsoDate` estão cobertos em `lib/schedule.spec.ts`. Os componentes não têm teste, o que está de acordo com a techspec (validação via QA).

## Issues

### 🔴 Críticos
Nenhum.

### 🟠 Maiores
Nenhum.

### 🟡 Menores
1. **"Vencida" diverge da regra do lote (RF-11).** `lib/schedule.ts:28` usa `isoDate < today`, enquanto a API (`fixed-expenses.repository.ts:161`) usa `lte(dueDate, until)`. Se a única parcela pendente vence **hoje**, `fixed-expense-detail-page.tsx:27` esconde o botão "Marcar vencidas como pagas", mas a API a marcaria. Alinhe o critério do botão ao da API, mantendo o rótulo "Vencida" estrito se quiser:
   ```ts
   const today = toIsoDate(new Date())
   const hasPayablePending = installments.some(i => !i.paidAt && i.dueDate <= today)
   ```
2. **Exclusão pode piscar o ErrorBoundary.** Em `use-fixed-expense-mutations.ts:51`, o `invalidate()` refaz o fetch da query de detalhe ainda montada, que vai dar 404 para o id excluído. Se a resposta chegar antes do `navigate` (`fixed-expense-detail-page.tsx:35`) desmontar a página, o card de erro aparece por um instante. Sugestão: no `onSuccess` do delete, `queryClient.removeQueries({ queryKey: fixedExpensesKeys.detail(id) })` antes de invalidar a lista.
3. **Foco perdido ao sair da edição inline.** Em `installment-amount-cell.tsx`, ao salvar, cancelar ou apertar Esc, o input desmonta e o foco cai no `body`. Para quem usa teclado, guarde um `ref` do botão de editar e devolva o foco (`requestAnimationFrame(() => editButtonRef.current?.focus())`).
4. **Mensagem de erro não some ao digitar**: `installment-amount-cell.tsx:80`. Chame `setError(null)` no `onChange`.
5. **Inconsistência de padrão no form**: `edit-fixed-expense-dialog.tsx:51-65` monta o `useForm` inline, enquanto o cadastro usa o hook `use-create-fixed-expense-form.ts`. Extraia um `use-edit-fixed-expense-form.ts` para seguir o padrão da feature (e de `credit-card/hooks/forms`).
6. **4.4 (verificação manual do caso real)** sem evidência registrada. Valide no QA (`execute-qa`) o critério do PRD: editar o valor da parcela 12 propaga a estimativa para as posteriores até a próxima confirmada.
7. **`tasks.md`** ainda tem 4.0 como `[ ]`.

### 🟢 Positivos
- Pago/pendente e estimado/confirmado têm **texto + cor** (`InstallmentPaidSwitch` com `<label htmlFor>`, `EstimatedBadge`, "Vencida" com ícone `aria-hidden`), como pede a techspec.
- Botões só com ícone têm `aria-label` contextual ("Editar valor da parcela N"). A próxima parcela é marcada com `aria-current` e `TableCaption` `sr-only`.
- A edição inline aceita Enter (via `<form>`) e Esc, valida antes do `mutate` e trata pending/erro (toast).
- A exclusão usa o `ActionAlertDialog` do projeto com `intent="destructive"` e texto explícito do impacto (RF-15).
- `EditFixedExpenseDialog` usa `values` + `reset(defaultValues)` no fechamento e mantém o form sincronizado com o servidor após o refetch.
- O lote mostra feedback com a contagem real retornada pela API.

## Próximo passo
Sem bloqueios. Ajustar os menores 1 e 2 (regra e robustez) é recomendado antes do QA. Os demais podem ir junto com o review final da branch.
