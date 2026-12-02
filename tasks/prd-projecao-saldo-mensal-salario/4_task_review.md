# Review — Task 4.0 Web: tela de projeção

> Task: `tasks/prd-projecao-saldo-mensal-salario/4_task.md`

## Veredito
**APROVADO COM OBSERVAÇÕES**

## Resumo
A rota `/projection` entrega resumo, seletor de cenário em URL (`nuqs`), gráfico Recharts, tabela, sheet de detalhe do mês e navegação de 12 em 12 meses. Também extrai o `QueryBoundary` compartilhado, adiciona o item "Projeção" no menu e faz as mutações de despesas fixas invalidarem `['projection']`. A lógica de cenário (`lib/scenario.ts`) está correta e coerente com a API: resultado e acumulado vêm prontos do backend, e o web só escolhe o campo do cenário. Não há crítico. O ponto maior é um waterfall de suspense (e acoplamento de erro) causado pelo `useMembers` dentro do `IncomeSettingsDialog`, que é montado na página.

## Verificação
- Typecheck (`npx tsc -b`): OK nos arquivos da task. Os erros restantes estão em `update-purchase-form.tsx`, `use-update-purchase-form.ts` e `subscriptions-card.tsx`, de outra frente não commitada.
- Lint (`npx biome check`): OK, 40 arquivos checados.
- Testes (`npx vitest run`): OK, 38 passando. `scenario.spec.ts` cobre os dois cenários, o mês de maior falta e o acumulado final.

## Issues

### 🔴 Críticos
Nenhum.

### 🟠 Maiores

**1. Waterfall de suspense e erro acoplado por causa do `useMembers` no `IncomeSettingsDialog`**
`components/projection-page.tsx:70,100` monta o `IncomeSettingsDialog` na renderização da página. Ele chama `useMembers()`, um `useSuspenseQuery`, já no corpo do componente (`income-settings-dialog.tsx:136-138`), e não só quando o dialog abre.
- A página faz prefetch só de `['income']` (`usePrefetchIncome`). `['members']` só começa a carregar depois que a projeção resolve, o que dá um segundo ciclo de suspense no carregamento inicial. A techspec pede "sem waterfalls".
- Uma falha em `GET /members` derruba a tela inteira de projeção no `QueryBoundary`, embora os membros só sejam necessários dentro do dialog.

Correção (uma das duas):
```tsx
// projection-page.tsx — start members in parallel with projection/income
usePrefetchQuery(membersQueryOptions)
```
ou mover `useMembers` para um subcomponente renderizado só dentro do `DialogContent` aberto (por exemplo, `MyMemberField`), com seu próprio `Suspense`.

### 🟡 Menores

1. **Cada troca de período suspende a página inteira** (`projection-page.tsx:123,140`). A nova query key de `useProjection` suspende e o `QueryBoundary` troca a tela inteira pelo skeleton: o layout pisca, o scroll se perde e o foco sai do botão ‹ ›. Sugestão: usar a opção `startTransition` do `nuqs` (`useQueryStates(..., { startTransition })`) com `useTransition`, para o React manter a UI anterior enquanto carrega e só esmaecer a área de dados.
2. **"Extras no período" mostra R$ 0,00 no cenário "Sem extras"** (`scenario.ts:51`, que soma `m.extras`, zerado no cenário sem extras). O RF-16 pede o total de extras do período, e mostrar zero sugere que não há extras cadastrados. Sugestão: no resumo, somar `extrasTotal` dos `ProjectionMonth` independentemente do cenário e, no modo "Sem extras", indicar "(ignorados neste cenário)".
3. **"Renda líquida mensal" usa `months[0].salaryNet`** (`projection-page.tsx:49`). Se o período navegado começar antes da primeira vigência, o card mostra R$ 0,00. Se houver aumento no meio do período, o valor fica defasado. Sugestão: um rótulo "no início do período", ou mostrar o líquido vigente hoje.
4. **"Ocultar valores" deixa escapar o sinal.** O `SignedAmount` (`projection-summary.tsx:36-51`) mantém a cor verde ou vermelha e o `+`/`−` fica dentro do `HiddenValue`, mas a tabela tem o `sr-only` "Sobra:"/"Falta:" (`projection-table.tsx:98`). O rótulo "Sobra no mês"/"Falta no mês" do sheet (`month-detail-sheet.tsx:133`) e o hint "Sobra/Falta no período" do resumo também ficam visíveis. No gráfico, as alturas relativas das barras continuam visíveis. Se o modo ocultar existe por privacidade, aplique uma cor neutra e um texto genérico quando `hideValues` estiver ativo.
5. **O nome acessível do botão de período é só o intervalo** ("Dez/2026 – Nov/2027"), e o propósito ("Voltar para o mês atual") está apenas em `title` (`projection-page.tsx:127-135`). Use `aria-label={`Período ${range}. Voltar para o mês atual`}`.
6. **`lib/scenario.ts` importa o tipo `Scenario` de `hooks/use-income`**, o que inverte a dependência lib → hooks. Mova `SCENARIOS`/`Scenario` para `lib/scenario.ts` (ou `api/schemas.ts`) e importe de lá no hook.
7. **`month-detail-sheet.tsx:27` usa `React.ReactNode` sem importar `React`.** Funciona hoje pelo namespace global dos tipos, mas o padrão dos outros arquivos é `import type { ReactNode } from 'react'`.
8. **A key `fixed.fixedExpenseId` no sheet** (`month-detail-sheet.tsx:113`) pressupõe no máximo uma parcela por despesa fixa por mês. Como `buildProjection` não agrega por `fixedExpenseId`, um caso com duas parcelas no mesmo mês gera key duplicada. Use uma key composta com o índice ou agregue na API.
9. **Sem teste de componente.** Não há `@testing-library/react` para a página ou para a tabela (ex.: estado vazio quando `salaries.length === 0`, ou clique na linha abrindo o detalhe). A techspec exige só os specs de lib, então isso não bloqueia.

### 🟢 Positivos
- `toScenarioMonth` e `summarizeScenario` são puros e memoizados. O resultado e o acumulado vêm da API (`resultWith/WithoutExtras`, `cumulative*`), sem recalcular no cliente, o que elimina divergência entre web e backend. O `extrasGain` (RF-13) aparece no sheet.
- O RF-8 é coberto de forma robusta: `staleTime: 0` + `refetchOnMount: 'always'` na projeção, e as mutações de despesas fixas invalidam `['projection']` (`use-fixed-expense-mutations.ts:18`).
- Acessibilidade bem tratada: `TableCaption` sr-only, gráfico com `role="img"` + `aria-label` apontando a tabela como alternativa textual, linha com `<button>` focável (com `stopPropagation` para não disparar duas vezes), `aria-current="date"` no mês corrente, badge "Estimado" textual e sobra/falta com cor + sinal + texto.
- O estado vazio orienta o cadastro quando não há salário, e o loading usa um skeleton com `role="status"`. O erro sai pelo `QueryBoundary` reutilizável, e `FixedExpensesBoundary` virou re-export sem duplicação.
- `shiftPeriod` trata a virada de ano com módulo seguro para valores negativos. Cenário e período ficam na URL, então são compartilháveis e sobrevivem ao reload.
- O gráfico respeita "ocultar valores" no eixo e no tooltip.

## Próximo passo
Resolver o maior 1 (prefetch de membros ou isolar `useMembers` no conteúdo do dialog). Os menores 1, 2 e 4 melhoram bastante a experiência e podem ser feitos junto. Depois disso, seguir para a QA (`execute-qa`), validando o critério de aceite do caso real (13º em nov/dez de 2027 com +R$ 3.850,63 no cenário "Com extras").
