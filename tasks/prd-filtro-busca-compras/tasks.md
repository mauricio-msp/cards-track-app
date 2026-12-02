# Tarefas — Filtro/Busca de Compras

> Base: `tasks/prd-filtro-busca-compras/prd.md` + `tasks/prd-filtro-busca-compras/techspec.md`.
> Cada tarefa tem seu arquivo `[N]_task.md` com detalhe e testes.

## Ordem de execução

- [x] **1.0** Setup vitest (web) + função pura de filtro — lógica de busca testada isolada → `1_task.md`
- [x] **2.0** Estado de busca + debounce — `search` no `usePurchasesFilter` + `use-debounced-value` → `2_task.md`
- [x] **3.0** UI da busca + integração na lista — `PurchasesSearch`, filtro + 2º empty, montagem → `3_task.md`

## Notas de sequência

- Estritamente sequencial: **1.0 → 2.0 → 3.0**.
- 1.0 é pré-requisito de tudo (traz o vitest e a função pura que a lista consome).
- 2.0 fornece o estado (`search`) que 3.0 lê no componente e na lista.
- 3.0 é a única com efeito visível — é o alvo do `execute-qa`.
- Sem tarefa de API/schema (feature client-side).
