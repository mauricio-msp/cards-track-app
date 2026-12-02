---
name: execute-review
description: Faz code review completo de uma branch/mudança — analisa `git diff`, verifica conformidade com as rules do projeto, valida a suíte de testes e checa aderência à Techspec e às Tasks. Gera um relatório de review com problemas classificados por severidade e um veredito (aprovado / com ressalvas / reprovado). Use quando o usuário pedir code review, quiser validar qualidade antes do merge, ou revisar as mudanças de uma feature inteira. Não use para QA E2E (execute-qa), correção de bugs (execute-bugfix), revisão de uma única task (task-review), nem implementação (execute-task).
---

# Code Review

Revisa as mudanças de uma branch/feature contra os padrões do projeto, a Techspec e as Tasks, e produz um relatório com veredito. Difere do `task-review` (que revisa **uma** task recém-implementada): aqui o escopo é o conjunto de mudanças da branch antes do merge.

## Procedimento

### Passo 1 — Análise da documentação (obrigatório)
1. Leia `tasks/prd-[slug]/techspec.md` para entender as decisões arquiteturais esperadas.
2. Leia `tasks/prd-[slug]/tasks.md` para saber o escopo que deveria ter sido implementado.
3. Leia o `CLAUDE.md` (raiz e `web/CLAUDE.md`) para os padrões obrigatórios.
4. Não pule — entender o contexto é fundamental para o review.

### Passo 2 — Análise das mudanças (obrigatório)
1. Rode os comandos git para entender o que mudou:
   - `git status` — arquivos modificados.
   - `git diff` e `git diff --staged` — todas as mudanças.
   - `git log main..HEAD --oneline` — commits da branch.
   - `git diff main...HEAD` — diff completo da branch.
2. Para cada arquivo modificado: analise linha a linha, verifique aderência aos padrões, identifique problemas potenciais.
3. Leia o **contexto completo** dos arquivos modificados, não só o diff.

### Passo 3 — Conformidade com as rules (obrigatório)
Para cada mudança, verifique:
- Nomeação conforme os padrões (kebab-case em arquivos web).
- Estrutura de pastas (`api/src/modules/<entidade>/`, `web/src/features/<domínio>/`).
- Padrões do card-track: shadcn como base, TanStack Query only (sem `fetch` direto no componente), sem `React.FC`, sem `any`.
- Nenhuma dependência não autorizada introduzida (sempre `pnpm`, nunca `npm`/`yarn`).
- Padrões de tratamento de erro; loading/error/empty tratados no web.
- Idioma (PT-BR no conteúdo, identificadores em inglês).

### Passo 4 — Aderência à Techspec (obrigatório)
Compare a implementação contra a Techspec: arquitetura, componentes, interfaces/contratos, modelo de dados, endpoints/rotas Fastify, integrações — tudo como especificado.

### Passo 5 — Completude das Tasks (obrigatório)
Para cada task marcada como concluída em `tasks.md`: o código correspondente foi implementado, critérios de aceite atendidos, subtarefas completas, testes da task presentes.

### Passo 6 — Execução dos testes (obrigatório)
- Web (dentro de `web/`): `npx tsc -b` (typecheck) + `npx biome check src` (lint/format) + `npx vitest run` (se houver testes).
- API (dentro de `api/`): `npx vitest`.
- Verifique: todos passam, testes novos para código novo, testes significativos (não só para coverage).
- **O review NÃO pode ser aprovado se algum teste ou o typecheck falhar.**

### Passo 7 — Qualidade de código (obrigatório)
Leia `references/code-quality-checklist.md` e avalie: complexidade, DRY, SOLID, nomeação, comentários, tratamento de erro, segurança, performance.

### Passo 8 — Gerar relatório (obrigatório)
1. Leia o template em `assets/review-report-template.md`.
2. Preencha todas as seções com os achados reais (severidade, arquivo, linha, sugestão).
3. Salve como `[slug]_review.md` (ou `review.md`) em `tasks/prd-[slug]/`.
4. Aplique o veredito:
   - **APROVADO**: todos os critérios atendidos, testes verdes, conforme rules e Techspec.
   - **APROVADO COM RESSALVAS**: critérios principais atendidos; poucos maiores não bloqueantes ou menores.
   - **REPROVADO**: testes/typecheck falhando, violação grave de rule, não-aderência à Techspec, ou problema de segurança.

## Tratamento de erros
- Sem mudanças no git → reporte que não há o que revisar.
- Testes/typecheck falham → status **REPROVADO** independente dos outros achados.
- Verifique se há arquivos que **deveriam** ter sido modificados e não foram.
- Crítica sempre construtiva — sugira a alternativa, não só aponte o problema.
