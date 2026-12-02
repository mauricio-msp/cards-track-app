# Task 4.0 — Web: tela de projeção

## Objetivo
Rota `/projection` com resumo, seletor de cenário, gráfico, tabela, detalhe do mês e navegação de período.

## Contexto
- PRD: RF-7..RF-17.
- Techspec: § Web, § Skills Aplicáveis.

## Dependências
3.0

## Subtarefas
- [x] **4.1** `lib/scenario.ts` + spec.
- [x] **4.2** `projection-summary`, `projection-chart`, `projection-table`, `month-detail-sheet`, `projection-page`.
- [x] **4.3** Rota, item de menu, invalidação de `['projection']` pelas mutações de despesas fixas.
- [x] **4.4** Estados loading/erro/vazio; `HiddenValue`.

## Critério de conclusão
Tela mostra o caso real; `tsc -b`, Biome e vitest OK.
