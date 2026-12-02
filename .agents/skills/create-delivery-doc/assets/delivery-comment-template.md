<!-- Comentário de entrega — cole no card/issue do GitHub Kanban. -->

## ✅ Tarefa concluída — [Nome da Feature]

### Resumo
[O quê + porquê, 2–3 linhas a partir do PRD.]

### Pedidos do card atendidos
| Pedido / Correção | Como foi atendido |
|-------------------|-------------------|
| [pedido do card] | [entrega correspondente + arquivo/commit] |

### Entregue (tasks)
- [x] [N] [nome da task] — review: APROVADO
- [x] [N] [nome da task] — review: APROVADO COM RESSALVAS ([obs])

### Verificação
- Typecheck (`npx tsc -b`): ✅ / ❌ / — não executado
- Lint (`npx biome check src`): ✅ / ❌ / —
- Testes (`npx vitest`): ✅ [X passando] / ❌
- QA (Playwright · WCAG 2.2): ✅ [Y de Z requisitos] / — não executado
- Bugs corrigidos: [BUG-01, BUG-02] (com testes de regressão) / nenhum
- Review final (`execute-review`): APROVADO / COM RESSALVAS / — não executado

### Commits
```
[git log main..HEAD --oneline]
```

### Arquivos alterados
```
[git diff --stat main...HEAD — resumo]
```

---
<sub>Gerado por `create-delivery-doc`.</sub>
