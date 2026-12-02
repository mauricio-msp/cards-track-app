# Tech Spec — Filtro/Busca de Compras

> PRD: `tasks/prd-filtro-busca-compras/prd.md`. Esta spec descreve COMO. Referencie os requisitos por `RF-N`, não os recopie.

## Visão Geral da Arquitetura

Feature **100% web, client-side**. Nenhuma mudança em `api/`. A lista de compras já é carregada por `useCardPurchases(cardId)` → `getCardPurchases` (retorna `{ purchases: GetCardPurchasesItem[] }`, filtrada por mês/ano via query params server-side). A busca textual filtra **em memória** o array já retornado, compondo naturalmente em AND com o filtro de mês/ano (`RF-03`), pois o array já vem restrito ao período.

Fluxo: `Input` de busca → estado `search` (nuqs, URL) no hook `usePurchasesFilter` → `PurchasesList` lê `search` e aplica uma função pura de filtro sobre `sortedPurchases` → render + empty state.

## Desenho dos Componentes

### API (Fastify/Drizzle)
Nenhuma alteração. O payload de `GetCardPurchasesItem` já expõe os campos necessários (`description: string`, `category: string | null`, `members: { name: string }[]`) — validado em [get-card-purchases.ts](../../web/src/features/credit-card/api/get-card-purchases.ts). `search` **não** entra na query key `['cards', cardId, 'purchases', month, year]` (não dispara refetch).

### Web (React/Vite)

1. **Função pura de filtro** — novo `web/src/features/credit-card/lib/filter-purchases.ts`:
   - `normalizeText(v: string): string` — `v.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')` (case + acento-insensível, `RF-02`).
   - `purchaseMatchesSearch(purchase, term): boolean` — `true` se `normalizeText(term)` for substring de `normalizeText(description)`, de `normalizeText(category ?? '')`, ou de `normalizeText(m.name)` para qualquer `m` em `members`. Termo vazio/só espaço → `true`.
   - `filterPurchasesBySearch(purchases, term)` — retorna todos se termo vazio; senão `purchases.filter(p => purchaseMatchesSearch(p, term))`.
   - Alvo dos testes unitários (não depende de React/DOM).

2. **Estado** — estender [use-purchases-filter.ts](../../web/src/hooks/use-purchases-filter.ts):
   - Adicionar `search` ao `useQueryStates` via `parseAsString.withDefault('')`.
   - Expor `search`, `setSearch(value)`; incluir `search: null`/`''` no `clearFilters`.
   - `activeCount` passa a somar `search.trim() ? 1 : 0` (`RF-05`).
   - Mês/ano seguem indo pro query key; `search` fica de fora (client-only).

3. **Hook de debounce** — novo `web/src/hooks/use-debounced-value.ts` (`RF-04`): `useDebouncedValue<T>(value, delay=300)` com `setTimeout`/`clearTimeout` em `useEffect`. Não existe equivalente no repo.

4. **Componente de busca** — novo `web/src/features/credit-card/components/purchases/purchases-search.tsx`:
   - `Input` (shadcn, já existe) com ícone `Search` (lucide), `placeholder="Buscar compras…"`, `aria-label="Buscar compras"`.
   - Estado local `value` (input imediato) + `useDebouncedValue(value, 300)`; efeito escreve o valor debounced em `setSearch`.
   - Sincroniza limpeza externa: quando `search` do hook vira `''` (via "Limpar filtros"), reseta `value`.
   - Botão de limpar (`X`) inline quando há texto.

5. **Lista + empty state** — alterar [purchases-list.tsx](../../web/src/features/credit-card/components/purchases/purchases-list.tsx):
   - `const { search } = usePurchasesFilter()`.
   - `const filtered = useMemo(() => filterPurchasesBySearch(sortedPurchases, search), [sortedPurchases, search])`; mapear `filtered`.
   - Dois empties distintos (`RF-06`): (a) `data.purchases.length === 0` → "Nenhuma despesa" (período sem compras, atual); (b) senão e `filtered.length === 0` → novo "Nenhuma compra encontrada" com dica de limpar a busca.

6. **Posicionamento** — montar `<PurchasesSearch />` ao lado de `<PurchasesFilter />` na toolbar em [overview.tsx](../../web/src/features/credit-card/components/overview.tsx). Sem prop drilling: lista e busca compartilham estado via `usePurchasesFilter` (nuqs/URL).

## Skills Aplicáveis

- **`shadcn`** — usar `Input` existente; não reconstruir campo de busca. Ícone via lucide. **Nota:** os arquivos tocados usam a API **Radix** local (`PopoverTrigger asChild`, `SelectContent position="popper"`). O `Input` não usa `asChild`/`render`, então não há conflito; **não** migrar esses arquivos para Base UI nesta task (migração é trabalho à parte — ver `base-vs-radix`).
- **`frontend-design`** — layout da toolbar (busca + filtro alinhados, responsivo mobile/desktop como o padrão atual).
- **`ui-ux-pro-max`** — a11y do campo (label/`aria-label`, foco, limpar acessível) e clareza do empty state.
- **`vercel-react-best-practices`** — `useMemo` no filtro, debounce para evitar filtragem por tecla, evitar re-render desnecessário.

## Interfaces e Contratos

Nenhum contrato de API novo/alterado (sem endpoint, sem tipo compartilhado api↔web). Contratos internos do web:

```ts
// lib/filter-purchases.ts
type Purchase = z.infer<typeof GetCardPurchasesItem>
function filterPurchasesBySearch<T extends Purchase>(purchases: T[], term: string): T[]

// hooks/use-purchases-filter.ts (adições)
search: string
setSearch: (value: string) => void   // clearFilters também zera search
```

## Modelo de Dados

**Sem mudança de schema.** Nenhuma tabela/coluna nova; nenhum `drizzle-kit push`. A feature opera sobre dados já carregados no cliente.

## Pontos de Integração

- `usePurchasesFilter` (nuqs) é compartilhado por `PurchasesFilter`, `PurchasesList` e outras telas (`coverages-summary`, `member/overview`). Adicionar `search` ao hook é aditivo — os consumidores atuais ignoram o campo novo. Verificar que nenhum deles quebra com a chave de URL extra.
- Variante **pública** (`PublicPurchasesFilter` / public overview) **fora de escopo** — não recebe busca nesta task.

## Análise de Impacto

| Arquivo | Mudança | Risco |
|---------|---------|-------|
| `hooks/use-purchases-filter.ts` | +`search`, +`setSearch`, `clearFilters`/`activeCount` | Baixo — aditivo; consumidores existentes intactos |
| `features/credit-card/lib/filter-purchases.ts` | Novo (fn pura) | Nenhum |
| `hooks/use-debounced-value.ts` | Novo | Nenhum |
| `.../purchases/purchases-search.tsx` | Novo | Baixo |
| `.../purchases/purchases-list.tsx` | Filtra `filtered`, 2º empty | Médio — não regредir o empty atual nem a ordenação |
| `features/credit-card/components/overview.tsx` | Monta `<PurchasesSearch />` | Baixo — layout |

Regressão a vigiar: ordenação por data preservada; empty de "período sem compras" continua aparecendo quando não há compras.

## Estratégia de Testes

- **Unit (vitest, web)** — `filter-purchases.spec.ts` co-locado. Casos derivados dos RFs:
  - termo vazio → retorna todos (`RF-02`);
  - match em `description` (case-insensitive, `RF-02`);
  - match insensível a acento ("cafe" acha "Café") (`RF-02`);
  - match em `category` e tratamento de `category: null` (`RF-02`);
  - match em nome de membro (`members[].name`) (`RF-02`);
  - termo sem correspondência → `[]` (base do `RF-06`);
  - substring no meio da palavra ("cado" acha "Mercado").
- **Componente (opcional, RTL)** — sync do debounce e reset no "limpar filtros" podem ser cobertos manualmente no QA (`execute-qa`) para manter a task enxuta.

## Observabilidade

Sem logs/métricas novos — feature client-side puramente visual. Erros improváveis (fn pura + estado local). Nenhum tratamento de erro adicional necessário além do já existente na query.

## Comandos de Verificação

- Web typecheck: `npx tsc -b` (em `web/`).
- Web lint/format: `npx biome check src` (há `web/biome.json`; ignorar o script `lint` que aponta eslint).
- Web testes: `npx vitest run` (em `web/`). **Se o vitest ainda não estiver no web**, adicionar: `pnpm --filter web add -D vitest` — o teste da fn pura não precisa de jsdom/RTL.
- API: sem mudança → sem testes novos na `api`.
