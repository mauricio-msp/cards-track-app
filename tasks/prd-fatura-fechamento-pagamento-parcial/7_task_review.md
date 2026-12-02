# Review — Task 7.0 Web: fechar e reabrir fatura

> Task: `tasks/prd-fatura-fechamento-pagamento-parcial/7_task.md`

## Veredito
**APROVADO COM OBSERVAÇÕES**

## Resumo
A task entrega o fluxo completo de fechar e reabrir no web: camada `api/` com Zod, hooks com o preview carregado só com o diálogo aberto e mutations que invalidam `['cards', cardId]`, `['credit-cards']` e `['projection']`, os dois `AlertDialog` com preview e estados de loading e erro, e as ações controladas pelas flags `canClose`/`canReopen`. O contrato com a API bate: mês 0–11, coerente com `MONTHS` e com o DTO. Nada bloqueia a próxima task. Há um ponto maior, a promise rejeitada sem tratamento no confirmar, e alguns menores de UX e texto.

## Verificação
- Typecheck (`npx tsc -b`): **OK para a task.** Os 5 erros que aparecem já existiam e estão em arquivos fora da task (`update-purchase-form.tsx`, `use-update-purchase-form.ts` ×2, `subscriptions-card.tsx` ×2). Nenhum erro nos arquivos da 7.0.
- Lint (`npx biome check` nos 14 arquivos tocados): OK.
- Testes (`npx vitest run` no web): OK — 59/59 passando, em 12 arquivos.

## Avaliação dos desvios declarados

| Desvio | Parecer |
| --- | --- |
| Ação ao lado do badge, no footer (`InvoiceStatusSummary`), em vez de `DropdownMenu` no header | **Aceito.** O PRD (§ Experiência do Usuário) pede a ação "junto ao status da fatura atual", então este local atende o PRD melhor que a techspec. Também reaproveita o `Suspense` que já existe e evita montar um menu para uma única ação. Sugestão: atualizar `techspec.md` (§ Web, item `details.tsx`) e a subtarefa 7.3 para registrar a decisão. |
| `asChild` (API Radix) no `AlertDialogTrigger`/`Description` | **Aceito como dívida técnica.** O `components/ui/alert-dialog.tsx` instalado importa de `radix-ui`, e usar a API base num wrapper Radix quebraria o componente. Segue o mesmo padrão de `reconcile-anticipations-dialog.tsx`. Para quando houver a migração dos wrappers: `asChild` vira `render`. |
| `Button` comum no lugar de `AlertDialogAction` | **Correto.** A `Action` fecha o diálogo no clique. Com o `Button`, o diálogo continua aberto enquanto a mutation roda ou quando ela falha. Ver o item maior abaixo sobre o tratamento da rejeição. |
| Sem "navegar para a fatura aberta" quando o filtro está na fatura fechada aguardando vencimento | **Lacuna menor** (ver Menores, item 1). O fluxo principal do critério de conclusão funciona: o período padrão (`resolveTargetPeriod`) usa o dia de vencimento, então depois de fechar a fatura C a tela continua em C, mostrando "Fechada · manual" e o botão "Reabrir". |

## Issues

### 🔴 Críticos
Nenhum.

### 🟠 Maiores

1. **`mutateAsync` sem tratar a rejeição: o erro vira "Uncaught (in promise)"**
   - `components/invoice/close-invoice-dialog.tsx:52-55` e `components/invoice/reopen-invoice-dialog.tsx:37-40`.
   - Quando a API responde com erro (por exemplo 409 `InvoiceReopenWindowExpiredError`, ou `canReopen` desatualizado), o `onError` do hook já mostra o toast. Mas a rejeição de `mutateAsync` sobe para o `onClick` e ninguém a trata. O resultado é uma promise rejeitada sem tratamento no console. Esse é justamente o caminho de erro que motivou trocar o `AlertDialogAction` pelo `Button`. Também é provavelmente o motivo de não existir teste do caminho de erro: o vitest acusaria a rejeição não tratada.
   - `reconcile-anticipations-dialog.tsx` tem o mesmo padrão, mas isso não justifica repetir.
   - Correção: usar `mutate` com callback por chamada.
     ```tsx
     const { mutate, isPending } = useCloseInvoice(cardId)

     function handleConfirm() {
       mutate(undefined, { onSuccess: () => setOpen(false) })
     }
     ```
   - Depois da correção, incluir o teste: quando a mutation falha, o diálogo continua aberto e `toast.error` recebe a mensagem da API.

### 🟡 Menores

1. **Atalho para a fatura aberta (nota do review da 6.0).** Entre o fechamento previsto de C e o vencimento de C, a tela padrão mostra C (fechada, `canClose = false`). Nesse intervalo, fechar C+1 exige trocar o mês no filtro, o que ultrapassa a meta de "≤ 2 interações" do PRD. O impacto prático é baixo: o banco antecipar o fechamento de C+1 poucos dias depois de C fechar é raro, e quando o fechamento de C+1 se aproxima o vencimento de C já passou e o padrão já é C+1. Opção barata para fazer depois: no `InvoiceStatusSummary`, quando `status === 'closed' && !canReopen`, mostrar um link "Ver fatura aberta" que chama `setMonth/setYear` do `usePurchasesFilter` com o mês seguinte. Registrar como pendência, sem bloquear.

2. **O preview é refeito e "pisca" depois de confirmar.** `use-invoice-closing.ts:20-25`: invalidar `['cards', cardId]` também atinge `['cards', cardId, 'invoice', 'close-preview']`, que continua ativo porque o diálogo ainda está aberto. Como o `onSuccess` aguarda as invalidações antes do `setOpen(false)`, o preview é buscado de novo, agora para C+1. O diálogo pode mostrar por um instante o texto da fatura seguinte antes de desmontar (`canClose` vira `false` e remove o `CloseInvoiceDialog`). O botão "Fechando..." também fica preso até todos os refetches terminarem (cards, credit-cards, projection). Duas correções possíveis, que podem ser combinadas: fechar o diálogo antes, com o `onSuccess` por chamada do item maior; e/ou remover o preview do cache.
   ```ts
   queryClient.removeQueries({ queryKey: ['cards', cardId, 'invoice', 'close-preview'] })
   ```

3. **Preview velho ao reabrir o diálogo.** `useClosePreview` (`staleTime: 0`) mantém o dado em cache. Na segunda abertura, `isPending` é `false` e o diálogo mostra o preview anterior enquanto refaz a busca, e o botão de confirmar já fica habilitado. Sugestão: `gcTime: 0` no `useClosePreview`, ou bloquear o confirmar enquanto `preview.isFetching`.

4. **"Você pode reabrir até DD/MM" erra por um dia.** `close-invoice-dialog.tsx:41`. O reopen só aceita enquanto `today < naturalClosing` (`reopen-invoice.use-case.ts:33`), então no próprio dia do fechamento previsto a API recusa. Corrigir para "Você pode reabrir antes de DD/MM" ou "até a véspera do fechamento previsto".

5. **Escape fecha o diálogo durante a mutation.** O `Cancelar` fica desabilitado com `isPending`, mas o Escape continua chamando `onOpenChange(false)`. Sugestão: `onOpenChange={next => { if (!isPending) setOpen(next) }}` nos dois diálogos.

6. **O reopen não informa o número de compras antes de confirmar.** O RF-7 pede o efeito "quando houver". Não existe endpoint de preview para o reopen (a techspec só define `close-preview`), e o toast mostra a contagem depois. Aceitável, fica o registro: se for para cumprir o RF-7 à risca, falta um `reopen-preview`.

7. **`PreviewText` tem ternário aninhado e cálculo inline do mês seguinte.** `close-invoice-dialog.tsx:20-40`. Extrair `nextPeriod(month, year)` (um util puro, testável) e reaproveitar a ideia de `movedPurchasesText` para a frase de compras, em vez de três ternários.

8. **`data-icon="inline-start"` não tem efeito.** `invoice-status-summary.tsx:24,38`. O `button.tsx` instalado (variante Radix) não estiliza `data-icon`: o espaçamento vem de `has-[>svg]`. O atributo é inofensivo, mas não serve para nada. Também vale conferir no QA o alvo de toque de `size="xs"` (`h-6`, 24px): é o mínimo do WCAG 2.2 (2.5.8), no limite para uso no mobile.

9. **Cobertura de testes.** A 7.4 está atendida (renderiza o preview, chama a mutation, a ação some com `canClose = false`, reopen). Faltam o estado de erro do preview e a falha da mutation. O segundo depende do item maior.

### 🟢 Positivos
- **Ações pelas flags, não pelo status**, como pedia a nota do review da 6.0. Fica uma única fonte de verdade no servidor (`canReopen` já considera a janela e a C+1 fechada).
- **Preview carregado só com o diálogo aberto** (`enabled: open`), e o teste confere que `getClosePreview` não é chamado quando a ação não aparece.
- **Invalidação completa e centralizada** em `invalidateAfterClosing`: detalhe, lista/sidebar e projeção.
- **Toast de erro com a mensagem da API** e fallback, seguindo o padrão de `use-create-purchase`.
- **`AlertDialogDescription asChild={preview.isPending}`** evita colocar um `<div>` dentro de `<p>` durante o skeleton: HTML válido sem criar outro componente.
- **Copy clara no preview**: data efetiva, fechamento previsto, para qual fatura as compras vão e quantas são.
- **Testes de integração com RTL + `NuqsTestingAdapter`**, mockando só a camada `api/` e exercitando hook + componente de ponta a ponta. `movedPurchasesText` foi extraído e testado.
- Zod nas respostas, kebab-case, sem `React.FC`, sem `any`, código em inglês.

## Próximo passo
Seguir para a 8.0. Antes ou junto da 8.0, que vai reutilizar o mesmo padrão de diálogo com mutation:
1. Corrigir o item maior (`mutate` com `onSuccess` por chamada) nos dois diálogos e incluir o teste de falha.
2. De preferência no mesmo passo, resolver os menores 2–5: são ajustes pequenos nos mesmos arquivos.
3. Atualizar `techspec.md` e a subtarefa 7.3 com o novo local da ação. Registrar em `tasks.md` a pendência do atalho para a fatura aberta (menor 1).
4. No QA: conferir no navegador o badge "Fechada · manual" depois de fechar, a volta para "Aberta" depois de reabrir, e o alvo de toque dos botões `xs` no mobile.
