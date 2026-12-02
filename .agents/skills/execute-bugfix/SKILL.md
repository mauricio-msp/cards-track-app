---
name: execute-bugfix
description: Lê os bugs documentados em `bugs.md`, analisa a causa raiz, implementa correções com testes de regressão e valida a suíte de testes completa. Prioriza por severidade (alta → baixa), atualiza `bugs.md` com o status e gera um relatório final de bugfix. Use quando o usuário pedir para corrigir bugs, resolver os problemas encontrados no QA, ou rodar o fluxo de bugfix de uma feature. Não use para implementar feature nova (execute-task), code review (execute-review), nem QA E2E (execute-qa).
---

# Bugfix

Corrige os bugs registrados em `tasks/prd-[slug]/bugs.md` (normalmente gerados pela skill `execute-qa`), atacando a causa raiz e blindando com testes de regressão. Sem gambiarra.

## Procedimento

### Passo 1 — Análise de contexto (obrigatório)
1. Leia `tasks/prd-[slug]/bugs.md` e extraia TODOS os bugs documentados.
2. Leia `tasks/prd-[slug]/prd.md` para entender os requisitos afetados.
3. Leia `tasks/prd-[slug]/techspec.md` para as decisões técnicas relevantes.
4. Revise o `CLAUDE.md` para conformidade nas correções.
5. Não pule — contexto completo é fundamental para correções de qualidade.

### Passo 2 — Planejar as correções (obrigatório)
1. Para cada bug, gere um resumo de planejamento:
   - ID do bug, Severidade (Alta/Média/Baixa), Componente afetado.
   - Análise de causa raiz.
   - Arquivos a modificar.
   - Estratégia da correção.
   - Testes de regressão planejados (unit, integração, E2E).
2. Use o **Context7 MCP** para a doc atual das linguagens/frameworks/libs envolvidos.

### Passo 3 — Implementar as correções (obrigatório)
1. Corrija na ordem de severidade: Alta primeiro, depois Média, depois Baixa.
2. Para cada bug:
   a. Localize e leia o código afetado.
   b. Raciocine sobre o fluxo que causa o bug.
   c. Implemente a correção de **causa raiz** — sem workaround superficial.
   d. Rode `npx tsc -b` (web) após cada correção que toca o web.
   e. Rode os testes existentes para garantir que não houve regressão.

### Passo 4 — Testes de regressão (obrigatório)
1. Para cada bug corrigido, crie testes que:
   - Simulem o cenário original (o teste deve **falhar** se a correção for revertida).
   - Validem o comportamento correto com a correção aplicada.
   - Cubram edge cases relacionados.
2. Escolha o tipo de teste pela natureza do bug:
   - **Unit** (vitest): bug em lógica isolada de função/método.
   - **Integração**: bug na comunicação entre módulos (ex.: use-case + repository).
   - **E2E** (Playwright MCP): bug visível na UI ou em fluxo completo.

### Passo 5 — Validação visual com Playwright MCP (obrigatório p/ bugs de frontend)
Para bugs que afetam a UI:
   a. `browser_navigate` para acessar a aplicação.
   b. `browser_snapshot` para verificar o estado da página.
   c. Reproduza o fluxo que causava o bug.
   d. `browser_take_screenshot` para capturar evidência da correção.

### Passo 6 — Execução final dos testes (obrigatório)
1. Rode TODOS os testes: `npx vitest` (api) e `npx vitest run` (web, se houver).
2. Verifique 100% passando.
3. Rode `npx tsc -b` (web) e `npx biome check src` (web).
4. A tarefa NÃO está completa se algum teste ou o typecheck falhar.

### Passo 7 — Atualizar bugs.md (obrigatório)
Para cada bug corrigido, adicione à sua entrada:
   - **Status:** Corrigido.
   - **Correção aplicada:** descrição breve.
   - **Testes de regressão:** lista dos testes criados.

### Passo 8 — Gerar relatório final
1. Leia o template em `assets/bugfix-report-template.md`.
2. Preencha todas as seções com os resultados reais.
3. Salve como `bugfix-report.md` em `tasks/prd-[slug]/`.

## Tratamento de erros
- `bugs.md` não existe → pare e reporte ao usuário.
- Bug exige mudança arquitetural significativa → documente a justificativa antes de prosseguir.
- Novos bugs descobertos durante a correção → documente em `bugs.md`.
- Comece a implementação logo após o planejamento — não espere aprovação.
