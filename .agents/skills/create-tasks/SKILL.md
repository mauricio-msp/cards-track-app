---
name: create-tasks
description: Converte um PRD e uma Tech Spec existentes em uma lista sequenciada de tarefas de implementação — cada tarefa uma entrega funcional e incremental, com seus próprios testes. Gera tasks/prd-[slug]/tasks.md (índice) e arquivos [N]_task.md individuais. Use sempre que houver PRD + Techspec e o usuário quiser quebrar o trabalho em tarefas, planejar a implementação, ou gerar a lista de execução. Não use para criar o PRD (create-prd) ou a Techspec (create-techspec), nem para executar/implementar as tarefas (isso é da execução).
---

# Criação de Tarefas

Uma lista de tarefas transforma a Techspec em passos executáveis: cada tarefa é uma fatia funcional que entrega valor e pode ser verificada isoladamente. O leitor-alvo é um dev que vai implementar — clareza acima de brevidade.

Consome `prd.md` + `techspec.md` e produz `tasks.md` (índice) + `[N]_task.md` (detalhe por tarefa) na mesma pasta. Se qualquer um dos dois inputs faltar, não há base para quebrar em tarefas.

## Procedimento

### Passo 1 — Validar pré-requisitos
1. Confirme o slug da feature.
2. Verifique que `tasks/prd-[slug]/prd.md` **e** `tasks/prd-[slug]/techspec.md` existem (raiz do monorepo). Se faltar algum, **pare** e oriente rodar `create-prd`/`create-techspec` antes.

### Passo 2 — Analisar PRD e Techspec (obrigatório)
1. Leia o PRD inteiro (requisitos RF-N, casos extremos).
2. Leia a Techspec inteira (componentes, contratos, dados, estratégia de testes).
3. Identifique os componentes principais e suas dependências entre si.

### Passo 3 — Lista high-level para aprovação (obrigatório)
Aprovar a granularidade antes de detalhar evita reescrever 15 arquivos.

1. Monte a lista de tarefas de alto nível e **apresente ao usuário para aprovação antes de gerar qualquer arquivo**.
2. Organize por entrega lógica; ordene por dependência: o que é pré-requisito vem antes (na stack card-track, tipicamente API antes do web, ambos antes de testes E2E; numa feature web-only, util/setup antes de componente antes de integração na tela).
3. Cada tarefa deve ser uma entrega funcional e incremental, completável de forma independente.
4. Cada tarefa carrega suas próprias subtasks de teste (vitest na api; vitest + testing-library no web — conferir a Techspec).
5. Máximo ~15 tarefas — agrupe quando necessário.
6. Espere a aprovação antes do Passo 4.

### Passo 4 — Gerar os arquivos de tarefa (obrigatório)
1. Leia os templates em `assets/tasks-template.md` (índice) e `assets/task-template.md` (individual).
2. Crie o índice `tasks/prd-[slug]/tasks.md`.
3. Crie os arquivos individuais `tasks/prd-[slug]/[N]_task.md`.
4. Numere: `X.0` para tarefa principal, `X.Y` para subtarefas.
5. **Não repita** detalhe de implementação que já está na Techspec — referencie (`techspec.md § Desenho dos Componentes`, `RF-N`).

### Passo 5 — Reportar resultado
1. Liste os arquivos gerados.
2. Resuma a ordem de execução.
3. Indique o próximo passo: executar a primeira tarefa.

## Princípios
- Tarefa = entrega funcional incremental, verificável isolada.
- Dependências antes de dependentes.
- Teste é subtask da própria tarefa, não uma fase separada no fim.
- Referenciar PRD/Techspec, não recopiar.

## Checklist de qualidade
- [ ] PRD e Techspec lidos.
- [ ] Lista high-level aprovada pelo usuário.
- [ ] Arquivos gerados dos templates.
- [ ] Cada tarefa tem subtasks de teste.
- [ ] Numeração X.0 / X.Y aplicada.
- [ ] Arquivos salvos em `tasks/prd-[slug]/` e próximo passo indicado.

## Tratamento de erros
- PRD ou Techspec ausente → pare e direcione ao `create-prd`/`create-techspec`.
- Usuário rejeita a lista high-level → revise conforme o feedback e reapresente antes de gerar arquivos.
- Arquivos de tarefa já existem na pasta → confirme antes de sobrescrever.
