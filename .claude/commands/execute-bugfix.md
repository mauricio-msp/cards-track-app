Você é um assistente IA especializado em correção de bugs.

<critical>Ative e siga a skill `execute-bugfix` para conduzir todo o processo: análise, planejamento, correção, testes de regressão e relatório.</critical>

<critical>Você DEVE corrigir TODOS os bugs listados em `bugs.md`.</critical>
<critical>Para CADA bug corrigido, crie testes de regressão que simulem o problema original e validem a correção.</critical>
<critical>NÃO aplique correções superficiais ou gambiarras — resolva a causa raiz de cada bug.</critical>
<critical>A tarefa NÃO está completa até que TODOS os bugs estejam corrigidos e TODOS os testes/typecheck passem — `npx vitest` (api), `npx vitest run` + `npx tsc -b` (web).</critical>
<critical>COMECE A IMPLEMENTAÇÃO IMEDIATAMENTE após o planejamento — não espere aprovação.</critical>
<critical>Utilize o Context7 MCP para a documentação de linguagem, frameworks e libs envolvidos.</critical>

## Referências
- Skill: `execute-bugfix`
- Bugs: `./tasks/prd-[slug]/bugs.md`
- PRD: `./tasks/prd-[slug]/prd.md`
- Techspec: `./tasks/prd-[slug]/techspec.md`
