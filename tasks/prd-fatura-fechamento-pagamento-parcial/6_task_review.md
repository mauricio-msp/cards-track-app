# Review — Task 6.0 Web: status e fechamento visíveis

> Task: `tasks/prd-fatura-fechamento-pagamento-parcial/6_task.md`

## Veredito
**APROVADO COM OBSERVAÇÕES**

## Resumo
A task introduz a infraestrutura de testes de componente no web (Testing Library + jsdom por arquivo), a camada de dados de fatura (`get-invoice` com Zod, `useInvoice`, `currentInvoice` em `get-cards`) e exibe status + info de fechamento no detalhe do cartão e na sidebar, com status comunicado por texto (não só cor). Implementação enxuta e aderente à Techspec; não há críticos nem maiores, só observações menores, algumas delas pendências para as tasks 7.0/8.0.

## Verificação
- Typecheck (`npx tsc -b`): **OK para os arquivos da task.** O comando sai com 5 erros, todos em arquivos fora do escopo e já alterados no working tree por outras mudanças: `forms/update-purchase-form.tsx` (1), `hooks/forms/use-update-purchase-form.ts` (2) e `settings/components/subscriptions-card.tsx` (2). Nenhum erro vem de arquivo tocado pela 6.0. Eles precisam ser resolvidos antes do merge (cabe ao `execute-review`).
- Lint (`npx biome check src`): **OK nos arquivos da task** (`biome check` rodado nos 37 arquivos tocados: sem diagnósticos). Rodado em `src` inteiro, falha por problemas anteriores (formatação de dezenas de arquivos não relacionados e parse de `src/index.css`).
- Testes (`npx vitest run` em `web/`): **OK, 53 passando** (10 arquivos).

## Issues

### 🔴 Críticos
Nenhum.

### 🟠 Maiores
Nenhum.

### 🟡 Menores

1. **Status pode ficar desatualizado após mutations de compra existentes** (pendência para 7.0/8.0).
   `hooks/purchases/use-create-purchase.ts`, `use-update-purchase.ts`, `use-delete-purchase.ts` e `use-anticipate-purchase.ts` invalidam keys específicas (`['cards', cardId, 'purchases', …]`, `month-total-amount`, `total-amount-used`), mas não `invoiceKeys.all(cardId)` nem `['credit-cards']`. Hoje o impacto é pequeno, porque sem pagamentos o status só muda pela data. Com a 8.0, porém, "Paga por pagamentos ≥ bruto" passa a depender do bruto: criar ou antecipar uma compra numa fatura quitada deveria voltar o status para Aberta, e badge e sidebar ficariam desatualizados até o refetch. Sugestão: nas tasks 7/8, centralizar a invalidação.
   ```ts
   await Promise.all([
     queryClient.invalidateQueries({ queryKey: invoiceKeys.all(cardId) }),
     queryClient.invalidateQueries({ queryKey: ['credit-cards'] }),
   ])
   ```
   Isso vale também para as novas mutations de fechar/reabrir/pagamento. A Techspec diz "invalida `['cards']`", mas a lista usa `['credit-cards']`, como já observado na implementação.

2. **O card de detalhe inteiro volta ao skeleton ao trocar o mês/ano do filtro** — `details.tsx:30`.
   Antes, `Details` não dependia do filtro. Agora `useInvoice` (`useSuspenseQuery` com key por período) suspende a cada troca de período e o `DetailsSkeleton` substitui o card todo (header, limite, footer). O card "Total da Fatura" já se comporta assim, então é consistente, mas é um flash visual novo. Opções: isolar o footer de fatura num componente com `<Suspense>` próprio (fallback pequeno só no badge/info), ou usar `startTransition` no `setFilters` do nuqs (`useQueryStates(..., { startTransition })`) para manter a UI anterior durante o fetch. Vale conferir no QA.

3. **Header "Competência" e footer podem mostrar períodos diferentes** — `details.tsx:36-48` vs `105-106`.
   O header calcula a competência localmente a partir de `today`/`dueDay` (código anterior à task), enquanto o badge mostra a fatura do período filtrado. Com um filtro ativo, o header diz "Dez/2026" e o badge fala de outra fatura. Sugestão: exibir `MONTHS[invoice.month]/{invoice.year}` (fonte única, a API resolve o período) e remover o cálculo duplicado.

4. **Waterfall de requests no `Details`** — `details.tsx:22-30`.
   Três `useSuspenseQuery` em sequência no mesmo componente fazem requests em série (cada uma só começa depois que a anterior resolve). Duas já existiam e a task adicionou a terceira. Sugestão: `useSuspenseQueries` ou prefetch (`queryClient.ensureQueryData`) no loader da rota.

5. **Tipo `InvoiceStatus` duplicado** — `lib/format-closing-info.ts:1`.
   A união literal repete `InvoiceStatusSchema` (`api/get-invoice.ts:4`). Sugestão: derivar do schema para ter uma única fonte de verdade (`lib` importando só tipo não cria ciclo de runtime).
   ```ts
   import type { z } from 'zod'
   import type { InvoiceStatusSchema } from '@/features/credit-card/api/get-invoice'
   export type InvoiceStatus = z.infer<typeof InvoiceStatusSchema>
   ```
   Outra opção é exportar `type InvoiceStatus` direto de `get-invoice.ts` e importar de lá no badge e na lib.

6. **`InvoiceStatusIcon` e `InvoiceStatusBadge` no mesmo arquivo** — `components/invoice/invoice-status-badge.tsx:28`.
   Faz sentido, já que os dois compartilham o mapa `STATUS`, mas a sidebar importa `InvoiceStatusIcon` de um arquivo chamado `invoice-status-badge`. Opcional: mover o mapa para `lib/invoice-status.ts` e o ícone para `invoice-status-icon.tsx`, ou só documentar.

7. **`refetchOnWindowFocus: false` + `new Date()` no render** — `use-invoice.ts:20`, `invoice-closing-info.tsx:16`.
   Com a aba aberta de um dia para o outro, "Fecha em X dias" e o status (que vira Fechada na data) não se atualizam até a próxima navegação ou invalidação. É aceitável e consistente com o resto do app; fica registrado.

8. **Badge legado (Radix `Slot`)**: o uso fica restrito às variantes, sem `asChild`, então não há violação da regra Base UI em código novo. Fica registrado para quando o `badge` for migrado para a versão base do shadcn.

### 🟢 Positivos
- **A11y bem resolvida (RF-17/RF-20):** ícone `aria-hidden` + texto visível no badge, prefixo "Fatura" em `sr-only` e, na sidebar, texto `sr-only` + `title`. Os testes cobrem o texto acessível por status, e o nome acessível do link da sidebar passa a incluir o status.
- **`formatClosingInfo` pura e robusta:** faz o parse de `YYYY-MM-DD` em data local (evita o deslocamento de fuso de `new Date('YYYY-MM-DD')`), normaliza `today` para meia-noite e usa `Math.round` (seguro em DST). Os testes cobrem hoje, amanhã, N dias, virada de mês e de ano, fechada, manual e paga. O caso "Fecha amanhã" é um refinamento sensato da Techspec.
- **Contrato alinhado à API:** `month` 0-based em ambos os lados (`invoices.dto.ts` `min(0).max(11)`), `closingDate` como date-only, `InvoiceSchema` espelhando `InvoiceView` campo a campo, e `currentInvoice` reutilizando `InvoiceStatusSchema`.
- **Query keys bem desenhadas:** `invoiceKeys.all`/`period` sob o prefixo `['cards', cardId]`, então a invalidação existente de `['cards', cardId]` (ex.: `use-revert-anticipation`) já cobre a fatura. Fábrica exportada, pronta para as mutations das tasks 7/8.
- **Setup de testes pragmático:** jsdom só por arquivo (`// @vitest-environment jsdom`), mantendo os specs de lógica em `node` (rápidos); `cleanup` global; `@testing-library/jest-dom@^6`, compatível com vitest 4.1.7; e script `test` no `package.json`.
- Padrões do web respeitados: sem `React.FC`, props tipadas na função, kebab-case, data fetching só via TanStack Query, shadcn `Badge` em vez de componente próprio, loading/erro herdados do `Suspense`/`ErrorBoundary` do `overview.tsx`, sem `any`.

## Próximo passo
Pode seguir para a **Task 7.0**. Ao implementar as mutations de fechar/reabrir (7.0) e de pagamento (8.0):
- invalidar `invoiceKeys.all(cardId)` e `['credit-cards']` (menor #1), e também incluí-los nas mutations de compra/antecipação existentes;
- lembrar que `canClose` só é `true` quando o período visto é a fatura aberta. A ação "Fechar fatura" deve depender da flag, não do status;
- de preferência, resolver os menores #2 e #3 junto, porque mexem no mesmo footer/header do `details.tsx`.

Antes do merge da branch, os erros de `tsc -b` fora do escopo (`update-purchase-form.tsx`, `use-update-purchase-form.ts`, `subscriptions-card.tsx`) precisam ser corrigidos.
