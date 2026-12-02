---
name: create-delivery-doc
description: Gera o documento de entrega de uma feature/tarefa concluída — um comentário em Markdown pronto para colar no card/issue do GitHub Kanban. Agrega os artefatos do pipeline em `tasks/prd-[slug]/` (PRD, Techspec, Tasks, reviews de task, QA, bugs, bugfix, review final) + commits e diff da branch, e mapeia cada pedido/correção do card ao que foi entregue. Gera o arquivo para copy-paste (não posta no GitHub). Use como etapa final, quando a tarefa está pronta e o usuário quer documentar a entrega para o card do Kanban. Não use para criar PRD/Techspec/Tasks (create-*), implementar (execute-task), QA (execute-qa), bugfix (execute-bugfix) ou review de branch (execute-review).
---

# Documento de Entrega (GitHub Kanban)

Fecha o pipeline: consolida tudo o que foi feito numa tarefa e produz um **comentário em Markdown** para colar no card/issue do Kanban. As tarefas vêm do GitHub Kanban (descrição, detalhes, pedidos e correções); este documento presta contas de cada um desses pontos. **Só gera o arquivo — não posta** (copy-paste manual).

## Procedimento

### Passo 1 — Localizar o slug e coletar os artefatos (obrigatório)
1. Identifique o slug da feature (`tasks/prd-[slug]/`). Se houver dúvida, pergunte.
2. Leia todos os artefatos presentes na pasta:
   - `prd.md` — o quê / porquê (para o resumo).
   - `techspec.md` — decisões técnicas relevantes.
   - `tasks.md` + `[N]_task.md` + `[N]_task_review.md` — tasks entregues e veredito de cada review.
   - `bugs.md` + relatório de QA — resultado do QA e bugs encontrados.
   - `bugfix-report.md` — bugs corrigidos e testes de regressão.
   - relatório de `execute-review` — veredito final da branch.
3. Se algum artefato faltar, **não pare** — gere a entrega com o que existe e marque a seção correspondente como "não executado".

### Passo 2 — Recuperar a tarefa do Kanban (obrigatório)
1. Se o usuário informar o número/URL do card e o `gh` estiver autenticado, leia o card com `gh issue view <n>` (ou `gh issue view <url>`) para extrair descrição, detalhes e **pedidos/correções**.
2. Caso contrário, peça ao usuário para colar o conteúdo do card.
3. Liste cada pedido/correção do card e **mapeie ao que foi entregue** (rastreabilidade) — essa é a seção mais importante do documento.

### Passo 3 — Coletar evidências de git (obrigatório)
- `git log main..HEAD --oneline` — commits da branch.
- `git diff --stat main...HEAD` — arquivos alterados e linhas +/-.
- Se a branch base não for `main`, ajuste para a base correta.

### Passo 4 — Consolidar a verificação (obrigatório)
Reúna os resultados (dos relatórios; se não houver relatório, consulte/rode):
- Typecheck: `npx tsc -b` (web).
- Lint: `npx biome check src` (web).
- Testes: `npx vitest` (api) / `npx vitest run` (web).
- QA: requisitos verificados vs total, bugs (do relatório de `execute-qa`).
- Bugfix: bugs corrigidos + testes de regressão (do `bugfix-report.md`).
- Review final: veredito do `execute-review`.

### Passo 5 — Gerar o documento (obrigatório)
1. Leia o template em `assets/delivery-comment-template.md`.
2. Preencha todas as seções com os dados reais; omita/marque as que não se aplicam.
3. Salve em `tasks/prd-[slug]/delivery.md`.
4. Formato = comentário pronto para colar no card. **Não poste** via `gh`.

### Passo 6 — Entregar
Informe o caminho do arquivo e que basta copiar/colar no card do Kanban. Ofereça ajustes de tom/tamanho se o usuário quiser.

## Tratamento de erros
- Pasta `tasks/prd-[slug]/` não existe → peça o slug correto.
- Sem relatório de QA/review → gere a seção como "não executado" e avise o usuário.
- `gh` indisponível ou sem número do card → peça o conteúdo do card manualmente (não trave).
- Nenhum commit em `main..HEAD` → avise; a entrega ainda pode ser gerada a partir dos artefatos.
