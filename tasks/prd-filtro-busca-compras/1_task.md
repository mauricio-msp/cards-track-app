# Task 1.0 — Setup vitest (web) + função pura de filtro

## Objetivo
Configurar o vitest no `web/` e entregar a lógica de busca como função pura, coberta por testes unitários. Verificável isolada (sem UI/estado).

## Contexto
- Requisitos: `RF-02` (match contém, case-insensitive, sem acento, em `description`/`category`/nome de membro), base do `RF-06` (sem match → vazio).
- Techspec: `techspec.md § Desenho dos Componentes → Web (1)`, `§ Estratégia de Testes`, `§ Comandos de Verificação`.
- Shape do item: `GetCardPurchasesItem` em `web/src/features/credit-card/api/get-card-purchases.ts` (`description: string`, `category: string | null`, `members: { name: string }[]`).

## Dependências
Nenhuma.

## Subtarefas
- [ ] **1.1** Adicionar vitest ao web: `pnpm --filter web add -D vitest`. Adicionar script `"test": "vitest run"` no `web/package.json`. Config mínima (o teste da fn pura não precisa de jsdom/RTL).
- [ ] **1.2** Criar `web/src/features/credit-card/lib/filter-purchases.ts`:
  - `normalizeText(v)` → `v.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')`.
  - `purchaseMatchesSearch(purchase, term)` → substring de `normalizeText(term)` em description, `category ?? ''`, ou qualquer `members[].name` (normalizados). Termo vazio/espaço → `true`.
  - `filterPurchasesBySearch(purchases, term)` → todos se vazio; senão `.filter(...)`. Genérico sobre `T extends Purchase`.
- [ ] **1.3** Testes `filter-purchases.spec.ts` (co-locado): termo vazio → todos; match em description; case-insensitive; insensível a acento ("cafe"→"Café"); match em category + tratar `category: null`; match em nome de membro; termo sem match → `[]`; substring no meio ("cado"→"Mercado").

## Critério de conclusão
- `npx vitest run` (em `web/`) verde com todos os casos de 1.3.
- `npx tsc -b` e `npx biome check src` sem erros.
- Nenhum comportamento de UI alterado (só nova lib + infra de teste).
