# Task 3.0 — UI da busca + integração na lista

## Objetivo
Entregar a feature visível: campo de busca na toolbar de compras que filtra a lista em tempo real (debounced), com estado vazio próprio quando nada casa. Ponta a ponta, verificável no navegador.

## Contexto
- Requisitos: `RF-01` (campo visível), `RF-02` (via `filterPurchasesBySearch` da Task 1.0), `RF-04` (debounce), `RF-05` (limpar), `RF-06` (empty "Nenhuma compra encontrada").
- Techspec: `techspec.md § Desenho dos Componentes → Web (4), (5), (6)`, `§ Skills Aplicáveis`, `§ Análise de Impacto`.
- Skills: `shadcn` (usar `Input`, **não** migrar arquivos Radix p/ Base UI aqui), `frontend-design`/`ui-ux-pro-max` (layout + a11y do campo e do empty).

## Dependências
1.0, 2.0.

## Subtarefas
- [ ] **3.1** Criar `web/src/features/credit-card/components/purchases/purchases-search.tsx`: `Input` (shadcn) com ícone `Search` (lucide), `placeholder="Buscar compras…"`, `aria-label="Buscar compras"`. Estado local `value` + `useDebouncedValue(value, 300)` → efeito chama `setSearch`. Botão `X` de limpar quando há texto. Sincronizar reset externo: quando `search` do hook vira `''`, zerar `value`.
- [ ] **3.2** Alterar `purchases-list.tsx`: ler `search` de `usePurchasesFilter`; `const filtered = useMemo(() => filterPurchasesBySearch(sortedPurchases, search), [sortedPurchases, search])`; mapear `filtered`. Empty states distintos: (a) `data.purchases.length === 0` → "Nenhuma despesa" (atual); (b) senão e `filtered.length === 0` → novo "Nenhuma compra encontrada" (com ação/dica de limpar a busca). Preservar a ordenação por data.
- [ ] **3.3** Montar `<PurchasesSearch />` ao lado de `<PurchasesFilter />` na toolbar em `web/src/features/credit-card/components/overview.tsx` (responsivo, seguindo o padrão mobile/desktop atual).
- [ ] **3.4** Verificação manual/QA: digitar filtra a lista; acento/caixa ignorados; compõe com mês/ano; limpar filtros zera a busca e o input; empty aparece só quando há compras mas nenhuma casa. (Cobertura E2E detalhada fica no `execute-qa`.)

## Critério de conclusão
- Feature visível funcionando no navegador conforme `RF-01..RF-06`.
- `npx tsc -b` + `npx biome check src` + `npx vitest run` (web) sem erros.
- Sem regressão: empty de "período sem compras" e ordenação por data intactos; consumidores de `usePurchasesFilter` (coverages-summary, member/overview) não quebram.
