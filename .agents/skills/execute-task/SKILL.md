---
name: execute-task
description: Implementa uma tarefa do pipeline de tasks — lê o N_task.md + PRD + Techspec, carrega as skills necessárias pela tecnologia, analisa dependências, implementa com testes, marca a tarefa como completa em tasks.md e aciona o agente task-reviewer. Use quando o usuário pedir para implementar ou executar uma task específica de `tasks/prd-[slug]/`. Não use para criar PRD/Techspec/Tasks (create-*), para revisar branch/PR inteiro, ou para QA/bugfix.
---

# Execução de Task

Executa **uma** tarefa gerada pelo `create-tasks`, transformando o plano em código funcional com testes. A tarefa já vem especificada (objetivo, contexto, subtarefas, testes) — o trabalho aqui é implementar seguindo os padrões do projeto, sem improvisar.

## Procedimento

### Passo 1 — Configuração pré-task (obrigatório)
1. Leia `tasks/prd-[slug]/[N]_task.md` — a definição da tarefa.
2. Leia `tasks/prd-[slug]/prd.md` (contexto do produto) e `tasks/prd-[slug]/techspec.md` (decisões técnicas). Não pule.
3. Identifique as dependências (tarefas anteriores) e confirme que estão concluídas em `tasks.md`. Se uma dependência não está pronta, avise e pergunte se prossegue.

### Passo 2 — Carregar skills necessárias (obrigatório)
1. Identifique as tecnologias da tarefa (React/shadcn/TanStack Query no web; Fastify/Drizzle na api).
2. Carregue as skills correspondentes de `.claude/skills/` (`shadcn`, `frontend-design`, `vercel-react-best-practices`, `vercel-composition-patterns`, `ui-ux-pro-max`, `web-design-guidelines`).
3. Use o **Context7 MCP** para a doc atual das libs/frameworks envolvidos. Não codifique de memória sobre API de lib.

### Passo 3 — Análise da tarefa (obrigatório)
Gere um resumo curto: ID e nome da task, pontos do PRD, requisitos da Techspec, dependências, objetivos, riscos. Considere como a tarefa encaixa na arquitetura (`api/src/modules/<entidade>/`, `web/src/features/<domínio>/`).

### Passo 4 — Plano de abordagem (obrigatório)
Defina um passo a passo numerado antes de tocar código. Não pule etapas.

### Passo 5 — Implementação (obrigatório)
1. Comece a implementar logo após o plano.
2. Siga os padrões do `CLAUDE.md` e do `web/CLAUDE.md` (shadcn como base, TanStack Query only, sem `React.FC`, kebab-case, etc.).
3. Sem workarounds — correção de causa raiz.
4. Crie e rode os testes da tarefa antes de considerá-la pronta (vitest na api; vitest + `@testing-library/react` no web).
5. Verifique: `npx tsc -b` (web) e `npx biome check src` (web); vitest onde aplicável.

### Passo 6 — Marcar completa (obrigatório)
Após implementação + testes verdes, marque a tarefa como concluída (`[x] [N].0`) em `tasks/prd-[slug]/tasks.md`.

### Passo 7 — Review (obrigatório)
1. Acione o agente **@task-reviewer** (`.claude/agents/task-reviewer.md`, que segue a skill `task-review`) para revisar a implementação.
2. Resolva os issues apontados.
3. Não finalize a tarefa até os issues de review estarem resolvidos.

## Princípios
- Uma tarefa por execução; entrega funcional e verificável.
- Padrões do projeto acima de preferência pessoal.
- Teste faz parte da tarefa, não é fase separada.

## Tratamento de erros
- Arquivo da task não existe → pare e reporte.
- Dependência incompleta → avise e pergunte se prossegue.
- Testes falham → corrija antes de marcar completa.
- Verificação (`tsc -b` / Biome) quebra → corrija antes do review.
