# Review — Task 3.0 Web: configuração de renda e rendas extras

> Task: `tasks/prd-projecao-saldo-mensal-salario/3_task.md`

## Veredito
**MUDANÇAS SOLICITADAS**

## Resumo
A task entrega a camada de API/hooks da renda (`api/income-api.ts`, `api/schemas.ts`, `hooks/use-income.ts`), as sugestões de 13º/férias (`lib/income.ts` + spec) e os dialogs `IncomeSettingsDialog`, `ExtraIncomeDialog` e `ExtraIncomesList`. Os contratos batem com a API (schemas Zod espelham `income.dto.ts`, `month` 0-based, centavos) e a lógica de sugestão está correta e testada. Não há crítico, mas há quatro problemas maiores, dois deles bugs reais de fluxo nos dialogs: Enter no campo de desconto submete o formulário do salário, e o lançamento do 13º em duas chamadas deixa estado parcial e duplica em caso de erro. As correções são pequenas.

## Verificação
- Typecheck (`npx tsc -b`): OK nos arquivos da task. Os erros restantes estão em `update-purchase-form.tsx`, `use-update-purchase-form.ts` e `subscriptions-card.tsx`, que pertencem a outra frente não commitada e não fazem parte desta task.
- Lint (`npx biome check` em `src/features/projection`, `components/query-boundary.tsx`, `app-sidebar.tsx`, `routes/_app/projection.tsx`, `features/fixed-expenses`): OK, 40 arquivos.
- Testes (`npx vitest run`): OK, 38 passando em 8 arquivos.

## Issues

### 🔴 Críticos
Nenhum.

### 🟠 Maiores

**1. Enter no editor de descontos submete o formulário do salário e fecha o dialog**
`components/income-settings-dialog.tsx:96-123` (`DeductionsEditor` fica dentro do `<form onSubmit={handleSubmit}>` da linha 181)
Quem digita o nome ou o valor do desconto e aperta Enter dispara o `handleSubmit` do salário. O efeito é um `upsertSalary` com a vigência do mês corrente (o valor já vem pré-preenchido), o dialog fecha e o desconto não é adicionado. É o fluxo natural do teclado e afeta o critério "configurar em menos de 3 minutos".
Correção: tratar Enter nos inputs do desconto chamando o `handleAdd`, ou tirar o `DeductionsEditor` do `<form>` do salário.
```tsx
const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
  if (event.key === 'Enter') {
    event.preventDefault()
    handleAdd()
  }
}
// <InputGroupInput ... onKeyDown={handleKeyDown} />
```

**2. O 13º é criado em duas mutações sequenciais: estado parcial, duplicação no retry e rejeição não tratada**
`components/extra-income-dialog.tsx:131-141`; o mesmo padrão aparece em `income-settings-dialog.tsx:168-174`.
- Se a 2ª chamada falhar, a parcela de novembro já foi gravada e o dialog continua aberto com as duas. Um novo "Adicionar" grava novembro de novo, duplicando a renda, que entra em dobro no cenário "Com extras".
- `mutateAsync` rejeita e o `handleSubmit` async não tem `try/catch`, o que gera um `Uncaught (in promise)` no console. O toast já sai pelo `onError`.
- No caminho feliz aparecem dois toasts "Renda extra lançada!" e duas invalidações de `['income']` e `['projection']`.
- No `IncomeSettingsDialog`, se o salário salvar e o `updateSettings` falhar, o salário fica gravado e o dialog continua aberto sem nenhuma indicação disso.

Correção mínima: envolver o submit em `try/catch` e, no 13º, remover da lista local (`entries`) as parcelas que já foram gravadas, para que o retry não as duplique. O ideal é a API aceitar lote (`POST /api/income/extras` com array) ou o web usar uma única mutation com `Promise.all`, invalidar e mostrar o toast uma vez só.
```tsx
try {
  for (const entry of parsed) {
    await createExtra.mutateAsync({ ... })
    setEntries(current => current.filter(e => e !== entry)) // drop entries already saved
  }
  setOpen(false)
} catch {
  // error toast already shown by the mutation's onError
}
```

**3. RF-2 incompleto: a UI não mostra nem exclui vigências de salário**
`hooks/use-income.ts:91` (`useDeleteSalary` não é usado em lugar nenhum) e `income-settings-dialog.tsx:142` (mostra só o salário vigente hoje).
O usuário cadastra uma vigência futura (por exemplo, um aumento em mar/2027) e depois não consegue vê-la nem removê-la. O dialog sempre parte do salário de hoje e do mês corrente. Se ele errar a vigência, não há como corrigir pela UI, e a projeção passa a usar um valor que ele não enxerga. O endpoint `DELETE /api/income/salaries/:id` existe e não é usado.
Correção: listar `salaries` no dialog ("R$ X a partir de mmm/aaaa"), com botão de remover que chama `useDeleteSalary`, como já é feito no `DeductionsEditor`.

**4. Formulários com `useState` manual em vez de react-hook-form + Zod**
`income-settings-dialog.tsx`, `extra-income-dialog.tsx`
O checklist do projeto pede RHF + resolver Zod nos forms. Aqui a validação é manual (`setError`), com uma mensagem só para todos os campos, e o `aria-invalid` é aplicado em todas as parcelas do 13º mesmo quando só uma está errada (`extra-income-dialog.tsx:224,234`). Não bloqueia sozinho, mas é desvio de padrão. Se for mantido de propósito pela simplicidade, registre o motivo na techspec.

### 🟡 Menores

1. **A sugestão do 13º usa o salário vigente no mês corrente do ano escolhido, não o de nov/dez.** Em `extra-income-dialog.tsx:72-75`, quando o tipo é 13º, `ref` é `{ month: now.getMonth(), year: anoEscolhido }`. O RF-5 fala em "salário líquido vigente". Se houver uma vigência nova entre o mês corrente e novembro, a sugestão sai com o salário antigo. Correção: no 13º, calcular o líquido por parcela, com `salaryFor({ month: 10 | 11, year })`.
2. **Trocar o mês ou o ano sobrescreve o valor que o usuário editou** em Férias e 13º (`reset` em `extra-income-dialog.tsx:82-90`). O `keepTyped` só preserva o valor nos tipos sem sugestão. Sugestão: só reaplicar a sugestão se o campo ainda estiver com o valor sugerido anterior.
3. **A key do campo de valor muda junto com o mês** (`key={`${entry.year}-${entry.month}`}`, linha 224). Trocar o mês remonta o input e perde o foco e o cursor. Use `key={index}`, já que a lista é posicional.
4. **Em modo edição, um ano fora da janela do `MonthYearFields`** (`currentYear-1 … +4`, `month-year-fields.tsx:12-13`) deixa o Select em branco. Inclua o ano do registro nas opções.
5. **Descontos são gravados na hora, mas o dialog tem "Cancelar/Salvar".** "Cancelar" não desfaz desconto adicionado ou removido. Vale avisar isso no texto (ex.: "Descontos são salvos ao adicionar") ou separar visualmente essa seção.
6. **O valor do desconto usa `InputGroupInput` + `applyBRLMask`** (`income-settings-dialog.tsx:105-113`) em vez do `CurrencyInput` usado no salário. Isso deixa o campo sem o prefixo "R$" e diferente do resto do formulário.
7. **"Ocultar valores" não é respeitado no dialog de renda:** a lista de descontos e o "Líquido considerado" (`income-settings-dialog.tsx:80, 221`) usam `formatPrice` sem `HiddenValue`.
8. **Os botões de editar e excluir de cada renda extra têm o mesmo `aria-label`** ("Editar renda extra" / "Excluir renda extra", `extra-incomes-list.tsx:71,77`). Leitor de tela não distingue as linhas. Inclua tipo e mês: `` `Editar ${EXTRA_INCOME_LABELS[extra.kind]} de ${MONTHS[extra.month]}/${extra.year}` ``.
9. **O `ActionAlertDialog` mostra o texto truncado ao fechar.** Quando `toDelete` vira `null` durante a animação de saída, o conteúdo fica só "deixará de contar na projeção." (`extra-incomes-list.tsx:97-100`). Guarde o último item ou renderize o texto inteiro condicionalmente.
10. **Nomes divergem da techspec:** `api/income-api.ts` + `hooks/use-income.ts` + `lib/income.ts` no lugar de `get-income`/`get-projection`/`mutations`, `use-projection`/`use-income-mutations` e `extra-income-suggestions.ts`. É aceitável, mas vale atualizar a techspec para a QA e o review final não procurarem arquivos que não existem.

### 🟢 Positivos
- `suggestExtraIncome` divide o 13º preservando os centavos ímpares (`netSalary - half`) e tem teste para isso. O caso real do PRD (385063 × 2 e férias 256709) também está coberto.
- Os schemas Zod do web espelham o DTO da API, e `getIncome`/`getProjection` fazem `parse` da resposta, o que dá validação de contrato em runtime.
- A `useIncomeMutation` genérica centraliza a invalidação de `['income']` e `['projection']` (prefixo) e o tratamento de erro com mensagem PT-BR, sem repetição.
- O pré-preenchimento do "meu membro" usa o `settings.memberId` já resolvido pela API (fallback para o titular), e o `PUT /settings` só é chamado quando o valor muda.
- Os dialogs reinicializam o estado ao abrir (`handleOpenChange`), sem vazamento entre aberturas nem entre criar e editar.
- O tipo fica bloqueado na edição, o que evita converter um 13º (lançado como duas linhas) em outro tipo de forma inconsistente.

## Próximo passo
Corrigir os maiores 1 (Enter no desconto) e 2 (lançamento do 13º e rejeições não tratadas) e implementar o 3 (listar e excluir vigências). O 4 pode ser registrado como decisão consciente na techspec. Depois, re-revisar.
