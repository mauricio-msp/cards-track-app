---
name: create-techspec
description: Cria Especificações Técnicas (Tech Spec) a partir de um PRD existente, traduzindo requisitos de produto em decisões de arquitetura e guia de implementação. Faz análise profunda do repositório, usa o Context7 MCP para docs de frameworks/libs e Web Search para regras de negócio. Gera tasks/prd-[slug]/techspec.md. Use sempre que houver um PRD e o usuário quiser definir arquitetura, desenho técnico, contratos/interfaces, modelo de dados, ou "como implementar" uma feature. Não use para: criar o PRD (create-prd), quebrar em tarefas (create-tasks), escrever o código de fato, nem corrigir bugs.
---

# Criação de Tech Spec

Uma Tech Spec descreve **como** implementar o que o PRD definiu — arquitetura, componentes, interfaces, dados, testes. Ela nunca redefine o **o quê/porquê** (isso é do PRD). O objetivo é fechar as decisões técnicas antes de escrever código, para que a implementação seja mecânica.

Consome `prd.md` e produz `techspec.md` na mesma pasta. O slug é o elo — se o PRD não existe no caminho esperado, não há o que especificar.

## Procedimento

### Passo 1 — Validar pré-requisitos
1. Confirme o slug da feature. Se o usuário não deu, derive-o do pedido ou pergunte.
2. Verifique que `tasks/prd-[slug]/prd.md` existe (raiz do monorepo). Se faltar, **pare** e oriente rodar `create-prd` primeiro. Sem PRD, a spec vira suposição.

### Passo 2 — Analisar o PRD (obrigatório)
1. Leia o `prd.md` inteiro — não pule.
2. Extraia requisitos funcionais (RF-N), restrições e métricas de sucesso.
3. Liste o que precisa de decisão técnica.

### Passo 3 — Análise profunda do repositório (obrigatório)
A spec tem que encaixar na arquitetura que já existe, não inventar uma paralela.

1. Mapeie os módulos afetados. O card-track organiza a API em fatias verticais: `api/src/modules/<entidade>/` com `application/use-cases/<nome>/` e `infra/<entidade>.repository.ts`. O web fica em `web/src/` (componentes em `web/src/components/`).
2. Identifique: callers/callees, casos de uso existentes a reusar, schema Drizzle, rotas Fastify, validação, persistência, tratamento de erro, testes vizinhos.
3. Levante estratégias, padrões já usados no repo, riscos e alternativas. Prefira reusar o que existe.

### Passo 4 — Pesquisa (obrigatório)
1. Use o **Context7 MCP** (`resolve-library-id` → `query-docs`) para dúvidas sobre Fastify, Drizzle, React, e libs envolvidas. Não responda de memória sobre API de lib.
2. Se houver regra de negócio externa, faça Web Search.
3. Complete a pesquisa **antes** das perguntas ao usuário — chega preparado, não transfere pesquisa pra ele.

### Passo 5 — Clarificações técnicas (obrigatório)
Explore o projeto **antes** de perguntar. Só então use `AskUserQuestion` (≤4 perguntas/chamada) cobrindo o que a análise não resolveu:
- Posicionamento no domínio (qual módulo, novo ou existente).
- Fluxo de dados (API ↔ web).
- Dependências externas.
- Interfaces-chave (endpoints, tipos compartilhados).
- Cenários de teste.

Não avance sem as respostas. Sem canal interativo: use respostas já dadas no prompt; se faltarem, pare e reporte.

### Passo 6 — Mapear skills aplicáveis (obrigatório)
1. Liste skills em `.claude/skills/` relevantes à spec (ex.: `shadcn`, `frontend-design`, `ui-ux-pro-max` para UI; skills de referência de stack).
2. Anote onde a spec deve seguir cada uma, e justifique qualquer desvio.

### Passo 7 — Gerar a Tech Spec (obrigatório)
1. Leia o template em `assets/techspec-template.md` e siga a estrutura.
2. Entregue: visão de arquitetura, desenho de componentes (api + web), interfaces/contratos, modelo de dados (mudanças no schema Drizzle), endpoints, pontos de integração, análise de impacto, estratégia de testes, observabilidade, comandos de verificação.
3. Foque em COMO. Não repita os RFs do PRD — referencie (`RF-3`) em vez de recopiar.
4. Spec é especificação, não o código detalhado. Prefira libs existentes a solução custom.
5. Registre as skills do Passo 6 na seção "Skills Aplicáveis" do template.
6. Detecte os comandos de verificação pela config real (ex.: linter é Biome se houver `biome.json`, mesmo que o script `lint` do package.json aponte eslint) — não confie no nome do script.
7. Alvo ~2.000 palavras para densidade, não teto rígido: corte repetição e o que o PRD já diz antes de cortar conteúdo técnico. Texto PT-BR, identificadores em inglês.

### Passo 8 — Salvar a Tech Spec (obrigatório)
1. Salve em `tasks/prd-[slug]/techspec.md`.
2. Se já existir, confirme antes de sobrescrever.

### Passo 9 — Reportar resultado
1. Caminho final do arquivo.
2. Resumo das decisões técnicas centrais.
3. Próximo passo: rodar `create-tasks` para o mesmo slug.

## Princípios
- Tech Spec é COMO; o PRD é dono do o quê/porquê.
- Encaixar na arquitetura existente antes de propor nova.
- Preferir libs existentes a desenvolvimento custom.
- Testabilidade e observabilidade pensadas desde já.

## Checklist de qualidade
- [ ] PRD lido e requisitos extraídos.
- [ ] Análise profunda do repo feita (módulos, schema, rotas).
- [ ] Pesquisa via Context7/Web concluída antes das perguntas.
- [ ] Clarificações técnicas respondidas.
- [ ] Skills aplicáveis mapeadas.
- [ ] Tech Spec gerada do template, COMO e não O QUÊ.
- [ ] Comandos de verificação da stack incluídos (`npx tsc -b` web, vitest api).
- [ ] Arquivo salvo em `tasks/prd-[slug]/techspec.md` e próximo passo indicado.

## Tratamento de erros
- PRD ausente em `tasks/prd-[slug]/prd.md` → pare e direcione ao `create-prd`.
- Context7 MCP indisponível → caia para Web Search da doc oficial, e sinalize a limitação.
- Arquivo de saída já existe → confirme antes de sobrescrever.
