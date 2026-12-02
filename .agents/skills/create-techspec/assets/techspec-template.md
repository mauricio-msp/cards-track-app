# Tech Spec — [Nome da Funcionalidade]

> PRD: `tasks/prd-[slug]/prd.md`. Esta spec descreve COMO. Referencie os requisitos por `RF-N`, não os recopie.

## Visão Geral da Arquitetura

[Como a feature se encaixa na arquitetura do card-track. Módulos da API afetados (`api/src/modules/<entidade>/`), camadas web tocadas, e o fluxo ponta a ponta em alto nível.]

## Desenho dos Componentes

### API (Fastify/Drizzle)
[Casos de uso novos/alterados em `application/use-cases/`, repositórios em `infra/`. O que reusa do que já existe.]

### Web (React/Vite)
[Componentes novos/alterados, estado, chamadas à API, skills de UI aplicáveis (`shadcn`/`frontend-design`).]

## Skills Aplicáveis

[Registro do Passo 6: skills de `.claude/skills/` que esta spec deve seguir (ex.: `shadcn`, `frontend-design`, `ui-ux-pro-max`), onde se aplicam, e justificativa de qualquer desvio.]

## Interfaces e Contratos

[Endpoints (método, rota, request/response), tipos compartilhados, contratos entre api e web. Referencie os RFs que cada um atende.]

## Modelo de Dados

[Mudanças no schema Drizzle: tabelas/colunas novas ou alteradas. Se houver mudança de schema com dados no banco, usar `drizzle-kit push` (não migrate). Se não houver mudança, declarar explicitamente.]

## Pontos de Integração

[Onde a feature conversa com o resto: outros módulos, serviços externos, autenticação, filas. Dependências.]

## Análise de Impacto

[O que muda no código existente. Arquivos/funcões afetados, riscos de regressão, migração de dados se aplicável.]

## Estratégia de Testes

[Testes unitários e de integração. Casos derivados dos RFs e dos casos extremos do PRD. Onde ficam (vitest na api). Cenários mínimos a cobrir.]

## Observabilidade

[Logs, métricas, tratamento e sinalização de erro relevantes à feature.]

## Comandos de Verificação

[Como validar a implementação. Detecte os comandos reais pela config, não pelo nome do script (o `lint` do `web/package.json` pode estar stale):
- Web typecheck: `npx tsc -b`
- Web lint: **Biome** (`npx biome check src`) — há `web/biome.json`; ignore o script `lint` que aponta eslint.
- API testes: vitest
- Ajustar conforme os módulos tocados.]
