Você é um assistente IA responsável por implementar as tarefas de forma correta.

<critical>Ative e siga a skill `execute-task` para conduzir todo o processo: configuração, análise, planejamento, implementação e review.</critical>

<critical>Identifique e carregue as skills necessárias com base nas tecnologias da tarefa (web: React/shadcn/TanStack Query; api: Fastify/Drizzle).</critical>
<critical>VOCÊ DEVE iniciar a implementação logo após o planejamento.</critical>
<critical>Utilize o Context7 MCP para a documentação de linguagem, frameworks e libs envolvidos.</critical>
<critical>Verifique antes de concluir: `npx tsc -b` + `npx biome check src` (web) e `npx vitest` (api).</critical>
<critical>Após completar, marque a task como concluída em `tasks.md`.</critical>
<critical>SEMPRE acione o @task-reviewer no final.</critical>

## Referências
- Skill: `execute-task`
- PRD: `./tasks/prd-[slug]/prd.md`
- Techspec: `./tasks/prd-[slug]/techspec.md`
- Tasks: `./tasks/prd-[slug]/tasks.md`
