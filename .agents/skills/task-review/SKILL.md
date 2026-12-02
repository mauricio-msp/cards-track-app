---
name: task-review
description: Revisa a implementação de uma task concluída contra os padrões de código do projeto, o typecheck e a suíte de testes. Classifica os problemas por severidade (crítico, maior, menor, positivo) e gera um artefato de review estruturado. Use quando uma task foi concluída (via execute-task) e precisa de validação de qualidade antes de seguir. Não use para review de branch/PR inteiro, QA, ou correção de bug.
---

# Task Review

Valida a qualidade de uma task recém-implementada antes de avançar no pipeline. Revisa só o que mudou naquela task, contra os padrões do projeto, e produz um artefato de review com veredito.

## Procedimento

### Passo 1 — Identificar a task
1. Ache o `[N]_task.md` em `tasks/prd-[slug]/`. Se um número foi dado, use-o; senão, o mais recente.
2. Leia os requisitos da task por completo.

### Passo 2 — Identificar arquivos alterados
1. Use `git diff` e `git log` para achar os arquivos mudados nesta task.
2. Leia o contexto completo dos arquivos modificados, não só o diff.

### Passo 3 — Revisar contra os padrões
Leia `references/code-standards.md` e revise contra todos os critérios (idioma, nomeação, tamanho de função, efeitos colaterais, padrões do card-track: shadcn base, TanStack Query only, sem `React.FC`, kebab-case, sem `any`).

### Passo 4 — Classificar issues
Para cada problema, classifique:
- **CRÍTICO**: bug, falha de segurança, funcionalidade quebrada, `any`, erro sem tratamento.
- **MAIOR**: violação de padrão do projeto, teste faltando, nomeação ruim.
- **MENOR**: sugestão de estilo, melhoria opcional.
- **POSITIVO**: algo bem feito que merece reconhecimento.

### Passo 5 — Validar testes e tipos (obrigatório)
- Web: `npx tsc -b` (typecheck) + `npx biome check src` (lint) + `npx vitest run` (se houver testes no web).
- API: `npx vitest` (na pasta `api/`).
- Inclua falhas de typecheck/teste como issues CRÍTICOS no artefato.

### Passo 6 — Gerar artefato de review
1. Leia o template em `assets/review-artifact-template.md`.
2. Crie `[N]_task_review.md` na MESMA pasta do `[N]_task.md`.
3. Aplique o veredito:
   - **APROVADO**: sem críticos nem maiores. Pronto.
   - **APROVADO COM OBSERVAÇÕES**: sem críticos; poucos maiores não bloqueantes ou menores.
   - **MUDANÇAS SOLICITADAS**: há críticos, ou vários maiores a resolver.

## Diretrizes
- Minucioso e justo: revise cada arquivo mudado, mas reconheça o bom trabalho.
- Específico: cite arquivo e linha exatos.
- Ofereça solução: sugira a correção com exemplo, não só o problema.
- Artefato de review em PT-BR; exemplos de código em inglês.

## Tratamento de erros
- Nenhum arquivo de task encontrado → reporte e peça o número.
- `git diff` sem mudanças → reporte que não há o que revisar.
- Typecheck/testes falham → inclua no artefato como crítico.
