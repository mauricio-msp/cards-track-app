# Relatório de Bugfix — Empréstimo no Cartão com Antecipação com Desconto

## Resumo
- Data: 2026-11-27
- Total de Bugs: 7 (6 do QA + 1 descoberto no bugfix)
- Bugs Corrigidos: 6 (BUG-01 a BUG-06) + teste pré-existente dependente de data
- Testes de Regressão Criados: 8 unitários/integração (3 em `routes.spec.ts`, 5 em `installment-progress.spec.ts`) + 1 ajuste de spec (fake timers) + verificações E2E por bug

## Detalhes por Bug
| ID | Severidade | Status | Causa Raiz | Correção | Testes Criados |
|----|------------|--------|------------|----------|----------------|
| BUG-01 | Média | Corrigido | `preventDefault` no `onSelect` mantinha o menu aberto; diálogo montava com o `FocusScope` modal do menu ainda ativo | Menu fecha; diálogo abre no `onCloseAutoFocus` do menu; `returnFocusRef` devolve o foco ao botão de ações | E2E (dropdown, clique direito, Excluir, Desfazer) |
| BUG-02 | Baixa | Corrigido | DTO sem mensagens PT-BR + formatter padrão do Fastify prefixa `body/<campo>` | Mensagens PT-BR + `schemaErrorFormatter` na rota de antecipação | `routes.spec.ts` (3) + E2E fetch |
| BUG-03 | Baixa | Corrigido | Título `truncate` dividia a linha com badges sem quebra | `flex-wrap` no mobile, `sm:flex-nowrap` | E2E visual 390px |
| BUG-04 | Baixa | Corrigido | Restantes = total − elapsed; elapsed ignora antecipadas na fatura vista | `computeRemainingInstallments` (cards + members); `isComplete` não esconde ações de antecipados | `installment-progress.spec.ts` (5) + E2E |
| BUG-05 | Baixa | Corrigido | Esc do combobox propagava ao `DismissableLayer` do Dialog | `onEscapeKeyDown` ignora Esc com `aria-expanded="true"` | E2E (2 cenários) |
| BUG-06 | Baixa | Corrigido | Diálogo não controlado; submit só resetava o form; erro só no console | Diálogo controlado + `onSuccess` + toasts de sucesso/erro | E2E (salvar teste, excluir em seguida) |
| BUG-07 | Baixa | Aberto | `isComplete` esconde ações de compra 1x na fatura atual | — (fora do escopo aprovado) | — |

## Testes
- Typecheck api (`npx tsc --noEmit`): SEM ERROS
- Typecheck web (`npx tsc -b`): SEM ERROS NOVOS — 5 erros pré-existentes em `update-purchase-form.tsx`, `use-update-purchase-form.ts`, `subscriptions-card.tsx` (edição de compras fora do escopo)
- Lint (`npx biome check`): OK nos arquivos alterados (diferenças restantes = arquivos inteiros em CRLF, pré-existente)
- Vitest (api): TODOS PASSANDO — 69/69
- Vitest (web): TODOS PASSANDO — 22/22
- E2E (Playwright MCP): TODOS PASSANDO para BUG-01 a BUG-06

## Observações
- **Dados:** nenhum dado de teste remanescente — a antecipação de verificação do BUG-04 foi desfeita e o lançamento "TESTE QA (apagar)" do BUG-06 foi excluído (via endpoint de exclusão, por causa do BUG-07). O empréstimo Nubank segue como cadastrado (10 × R$ 572,43, sem antecipação).
- **Ambiente:** o `tsx watch` da api não recarregou alterações em arquivos importados neste Windows (mesmo PID desde o start). Foi preciso reiniciar o `pnpm dev` para validar BUG-02/BUG-04 — explica também a api desatualizada vista antes da Task 6.
- **Testes de componente:** o web não tem `@testing-library/react`/jsdom; as regressões de UI (BUG-01, 03, 05, 06) ficaram cobertas por E2E. Recomendo introduzir RTL numa feature dedicada.
- **Pendência:** BUG-07 (pré-existente) aguarda decisão.
