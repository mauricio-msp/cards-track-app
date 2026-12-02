# Review — Task 5.0 Web: card na aba do membro

> Task: `tasks/prd-despesa-fixa-fora-cartao/5_task.md`

## Veredito
**APROVADO COM OBSERVAÇÕES**

## Resumo
`MemberFixedExpenseCard` foi criado com o mesmo visual dos cards de cartão (rótulo "Despesa fixa", parcela N/total, estimado, vencimento e switch de pago). `PurchasesByCardView` ganhou `extraCards`, e o empty state só aparece sem cartões **e** sem extras. `PurchasesByCard` (autenticado) busca as despesas do mês do filtro com prefetch em paralelo. `PublicPurchasesByCard` não mudou (RF-19). O principal ponto é que uma falha do endpoint novo derruba o carrossel de cartões, que já existia.

## Verificação
- Typecheck (`npx tsc -b`): **OK nos arquivos da task**. Os erros globais estão fora do escopo (ver `3_task_review.md`).
- Lint (`npx biome check`): **OK** em `purchases-by-card.tsx`, `member-fixed-expense-card.tsx` e `app-sidebar.tsx`.
- Testes (`npx vitest run`): **OK, 27 passando**. Não há teste para a nova condição do empty state.

## Issues

### 🔴 Críticos
Nenhum.

### 🟠 Maiores
1. **Acoplamento de falha: erro em `/api/fixed-expenses/members/:id` derruba "Dívidas por Cartão".** Em `purchases-by-card.tsx:344-346`, o `useMemberFixedExpenses` (suspense) fica no mesmo componente/ErrorBoundary de `useMemberPurchases` (`member/components/overview.tsx:70-80`). Antes desta task, o carrossel de cartões só dependia de um endpoint. Agora, qualquer 500/parse error das despesas fixas troca **todos** os cartões pelo `MemberError`. A techspec também pede "queries independentes em Suspense próprio".
   Correção sugerida: isolar os extras num componente próprio com boundary local, que degrada para nada e não quebra os cartões:
   ```tsx
   function MemberFixedExpenseCards({ memberId }: { memberId: string }) {
     const { data: { items } } = useMemberFixedExpenses(memberId)
     return items.map(item => (
       <MemberFixedExpenseCard key={`${item.fixedExpenseId}-${item.installment.number}`} item={item} />
     ))
   }
   // extraCards={<ErrorBoundary fallback={null}><Suspense fallback={null}><MemberFixedExpenseCards … /></Suspense></ErrorBoundary>}
   ```
   Isso reabre a questão do empty state, que depende de saber se há extras. Uma saída é manter o `useMemberFixedExpenses` no pai, mas com `useQuery` (não suspense) + `isError` → `[]`, e mostrar um toast/alert discreto. Outra é aceitar o acoplamento e registrar a decisão na techspec. Qualquer uma serve, desde que seja consciente.

### 🟡 Menores
1. **Valor duplicado no card**: `member-fixed-expense-card.tsx:44-47` e `:70-74` mostram o mesmo `installment.amount` no conteúdo e no rodapé. Nos cards de cartão, o rodapé é o *total* de várias compras, então a repetição faz sentido lá. Aqui é redundante. Avalie mostrar no conteúdo só número/vencimento/estado e deixar o valor no rodapé.
2. **Tipo de `extraCards` diverge da techspec**: `purchases-by-card.tsx:216` usa `ReactNode[]` (a techspec diz `ReactNode`). O array é necessário para o `.length` do empty state, então está OK. Ajuste a techspec ou documente no JSDoc.
3. **Semântica de mês diferente entre cards**: sem filtro, os cards de cartão mostram a competência da fatura atual (`targetMonth`, que pode ser o mês seguinte), e o card de despesa fixa mostra o mês **calendário** corrente. É conforme a techspec, mas pode confundir o usuário perto do fechamento. Vale uma linha no QA para validar a percepção.
4. **Sem teste do empty state** (`!cardsWithPurchases.length && !extraCards.length`). Agora que o web tem vitest + Testing Library, um teste de `PurchasesByCardView` com `cardsWithPurchases=[]` e `extraCards=[<div key="x" />]` é barato e protege a regra (RF-16/RF-18). Exportar a view, ou testar via `PurchasesByCard` com mocks dos hooks, resolve.
5. **Link só com ícone** (`member-fixed-expense-card.tsx:27-34`): tem `aria-label`, mas o `ExternalLink` não tem `aria-hidden="true"`. Por consistência com os demais ícones da feature, adicione.
6. **`tasks.md`** ainda tem 5.0 como `[ ]`.

### 🟢 Positivos
- Composição via `extraCards` em vez de flag booleana (`vercel-composition-patterns`). Sem `extraCards`, o comportamento é idêntico, e a página pública continua sem chamar o endpoint (RF-19 garantido por construção).
- `usePrefetchMemberFixedExpenses` chamado **antes** do suspense de `useMemberPurchases` evita a cascata de requests.
- Query key inclui `memberId, month, year` e segue o `usePurchasesFilter`. O card some fora do intervalo porque a API filtra pelo mês (RF-18).
- O switch do card reutiliza `InstallmentPaidSwitch` com label contextual ("Parcela N de X paga"), e a invalidação por prefixo atualiza também a tela de cronograma (RF-17).
- `HiddenValue` com as mesmas dimensões dos cards de cartão. Visual consistente (`w-xs md:w-md shrink-0 snap-start`) e spacer `after:` do ScrollArea preservado.

## Próximo passo
Decidir e aplicar a estratégia do Maior 1 (isolar a falha ou registrar a decisão). Depois, seguir para `execute-qa` da feature, incluindo a verificação manual pendente da task 4.4.
