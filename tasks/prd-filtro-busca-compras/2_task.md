# Task 2.0 — Estado de busca + debounce

## Objetivo
Adicionar o estado `search` ao filtro de compras (via nuqs) e um hook de debounce reutilizável, sem ainda renderizar UI. Entrega a camada de estado que a Task 3.0 consome.

## Contexto
- Requisitos: `RF-03` (compõe com mês/ano), `RF-04` (debounce ~300ms), `RF-05` (limpar + `activeCount`).
- Techspec: `techspec.md § Desenho dos Componentes → Web (2) e (3)`, `§ Pontos de Integração`.
- Estado atual: `web/src/hooks/use-purchases-filter.ts` (nuqs `useQueryStates` com `month`/`year`). `search` **não** pode entrar no query key de `useCardPurchases` (`['cards', cardId, 'purchases', month, year]`).

## Dependências
1.0.

## Subtarefas
- [ ] **2.1** Estender `use-purchases-filter.ts`: adicionar `search` ao `useQueryStates` via `parseAsString.withDefault('')`. Expor `search` e `setSearch(value)`. Incluir `search: ''`/`null` no `clearFilters`. `activeCount` passa a somar `search.trim() ? 1 : 0`.
- [ ] **2.2** Criar `web/src/hooks/use-debounced-value.ts`: `useDebouncedValue<T>(value, delay = 300)` com `setTimeout`/`clearTimeout` em `useEffect`; retorna o valor debounced.
- [ ] **2.3** Testes: caso o vitest do web comporte hooks (RTL) sem custo, testar `useDebouncedValue` (valor só muda após o delay). Caso contrário, cobrir a lógica de `activeCount`/`clearFilters` por inspeção e deixar o comportamento do debounce para o QA da Task 3.0 — registrar a decisão.

## Critério de conclusão
- `usePurchasesFilter` expõe `search`/`setSearch`; `clearFilters` zera a busca; `activeCount` reflete a busca ativa.
- `useCardPurchases` **não** refetcha ao mudar `search` (search fora do query key).
- `npx tsc -b` + `npx biome check src` sem erros; testes existentes seguem verdes.
