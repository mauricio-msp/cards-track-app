# CLAUDE.md

Guia para agentes de IA ao trabalhar com o código deste repositório.

Monorepo **pnpm workspaces + Turborepo**: `apps/api` (Fastify + Drizzle) e `apps/web` (React 19 + Vite + TanStack Router/Query + Tailwind v4). Lint/format: **oxlint + oxfmt** na raiz. Banco: Postgres via `docker-compose.yml` na raiz (projeto docker `rateio`, container `rateio_db`, volume `rateio_pgdata`).

## Prioridades

- **Toda feature nova segue o pipeline de especificação**: `create-prd` → `create-techspec` → `create-tasks`. Comece pelo `create-prd` — **NÃO** pelo `superpowers:brainstorming` (o `create-prd` já faz a clarificação de requisitos).
- **Ative as skills** relevantes antes de implementar (ver tabela abaixo). Código que toca vários domínios ativa várias skills.
- **Rode os checks antes de concluir**: `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` (ou tudo junto: `pnpm check`).
- **Package manager é sempre `pnpm`** — nunca `npm`/`yarn`. Adicionar dep: `pnpm --filter <api|web> add <pacote>`.
- **Não use workarounds** — prefira correção de causa raiz.
- **Schema Drizzle com dados no banco**: `drizzle-kit push` (não `migrate`).
- **Não commite durante a implementação** — o usuário revisa e commita manualmente.

## Comandos do projeto

```bash
# Raiz (monorepo) - tarefas orquestradas pelo Turborepo
pnpm dev              # api + web juntos (turbo run dev)
pnpm dev:api          # só api
pnpm dev:web          # só web
pnpm build            # build de tudo
pnpm typecheck        # tsc em todos os apps
pnpm test             # vitest em todos os apps
pnpm lint             # oxlint (config .oxlintrc.json)
pnpm format           # oxfmt (config .oxfmtrc.json); format:check só valida
pnpm check            # lint + format:check + typecheck + test
pnpm db:up            # sobe o Postgres (docker compose, projeto `rateio`)
pnpm run setup:skills # recria o link .claude/skills → .agents/skills

# por app
pnpm --filter api db:push   # drizzle-kit push
```

## Pipeline de Feature (PRD → … → Review)

**Ponto de entrada de toda feature não-trivial.** Cada etapa consome o artefato da anterior em `tasks/prd-[slug]/` (raiz do monorepo) e **para (HALT)** se ele faltar. Fluxo completo ponta a ponta:

| #   | Etapa                   | Skill / Agent         | Requer                   | Gera                       |
| --- | ----------------------- | --------------------- | ------------------------ | -------------------------- |
| 1   | PRD (o quê / porquê)    | `create-prd`          | —                        | `prd.md`                   |
| 2   | Tech Spec (como)        | `create-techspec`     | `prd.md`                 | `techspec.md`              |
| 3   | Tasks (planejamento)    | `create-tasks`        | `prd.md` + `techspec.md` | `tasks.md` + `[N]_task.md` |
| 4   | Executar task           | `execute-task`        | `[N]_task.md`            | código + testes            |
| 5   | Review da task          | `@task-reviewer`      | task concluída           | `[N]_task_review.md`       |
| 6   | QA (E2E + snapshots)    | `execute-qa`          | feature implementada     | `bugs.md` + relatório QA   |
| 7   | Bugfix (regressão)      | `execute-bugfix`      | `bugs.md`                | correções + testes         |
| 8   | Review final da branch  | `execute-review`      | branch pronta            | relatório de review        |
| 9   | Doc de entrega (Kanban) | `create-delivery-doc` | artefatos + branch       | `delivery.md` (comentário) |

- **Slug** é a chave do contrato: kebab-case, sem acentos, sem stopwords, ≤4 palavras significativas. O mesmo slug amarra todas as etapas.
- `create-prd` clarifica (AskUserQuestion) → planeja → rascunha. Só O QUÊ/PORQUÊ, nunca implementação.
- `create-techspec` faz análise profunda do repo + Context7 MCP + mapeia skills de UI. Só COMO.
- `create-tasks` quebra em tarefas incrementais com testes; lista high-level aprovada antes de gerar os arquivos.
- `execute-task` implementa **uma** task por vez (lê PRD+Techspec, carrega skills pela tecnologia, testa, marca `[x]` em `tasks.md`) e sempre aciona o **@task-reviewer** ao final.
- `@task-reviewer` (agent em `.claude/agents/`) revisa **só a task** (segue a skill `task-review`); `execute-review` revisa a **branch inteira** antes do merge.
- `execute-qa` valida no navegador via Playwright MCP (WCAG 2.2) e registra bugs em `bugs.md`; `execute-bugfix` corrige por causa raiz com testes de regressão.
- `create-delivery-doc` fecha o ciclo: agrega os artefatos + commits/diff e mapeia cada pedido/correção do card do Kanban ao que foi entregue, gerando `delivery.md` (comentário para colar no card — **só gera, não posta**).
- **Comandos slash** em `.claude/commands/` (versionados) invocam cada skill: `/create-prd`, `/create-techspec`, `/create-tasks`, `/execute-task`, `/execute-qa`, `/execute-bugfix`, `/execute-review`, `/create-delivery-doc`.

## Skills no projeto

Skills custom vivem em `.agents/skills/` (fonte versionada, lida por qualquer IA que leia `agents`). O Claude Code lê de `.claude/skills/`; o link é criado no `pnpm install` (`scripts/link-skills.mjs`, via `postinstall`) — junction no Windows, symlink no Unix — e é **per-machine (gitignored)**. Recriar: `pnpm run setup:skills`. **Editar sempre em `.agents/skills/`** (`.claude/skills` é só o link); conteúdo PT-BR, identificadores em inglês.

Já `.claude/commands/` (comandos slash) e `.claude/agents/` (subagents, ex.: `task-reviewer`) são **versionados** — visíveis para o time. Só `.claude/skills` e `.claude/settings.local.json` ficam no `.gitignore`.

| Área              | Tecnologia                   | Skill                                                          |
| ----------------- | ---------------------------- | -------------------------------------------------------------- |
| PRD               | Requisitos de produto        | `create-prd`                                                   |
| Tech Spec         | Especificação técnica        | `create-techspec`                                              |
| Tasks             | Planejamento de tarefas      | `create-tasks`                                                 |
| Execução          | Implementar task             | `execute-task` (+ agent `task-reviewer` → skill `task-review`) |
| QA                | E2E, a11y (Playwright MCP)   | `execute-qa`                                                   |
| Bugfix            | Correção com regressão       | `execute-bugfix`                                               |
| Code review       | Review de branch pré-merge   | `execute-review`                                               |
| Entrega           | Doc pro card do Kanban       | `create-delivery-doc`                                          |
| Componentes React | React 19, hooks, performance | `vercel-react-best-practices`, `vercel-composition-patterns`   |
| UI / shadcn       | shadcn/ui, Tailwind v4       | `shadcn`, `frontend-design`                                    |
| Design / UX       | interface, acessibilidade    | `ui-ux-pro-max`, `web-design-guidelines`                       |

As skills de referência são vendorizadas em `.agents/skills/` — projeto self-contained, sem depender de instalação global.

## Estrutura do projeto

```
/                          # raiz (pnpm workspaces)
├── package.json           # scripts (turbo/oxlint/oxfmt) + postinstall (link de skills)
├── turbo.json  .oxlintrc.json  .oxfmtrc.json  docker-compose.yml
├── scripts/link-skills.mjs
├── .agents/skills/        # fonte das skills (versionada, cross-AI)
├── .claude/
│   ├── skills             # link → .agents/skills (per-machine, gitignored)
│   ├── commands/          # comandos slash (versionados)
│   └── agents/            # subagents, ex.: task-reviewer (versionados)
├── tasks/prd-[slug]/      # artefatos do pipeline (prd / techspec / tasks / bugs / reviews)
├── packages/              # configs/libs compartilhadas (vazio por ora)
├── apps/api/              # Fastify + Drizzle
│   └── src/modules/<entidade>/
│       ├── application/use-cases/<nome>/    # casos de uso
│       ├── infra/<entidade>.repository.ts   # persistência (Drizzle)
│       └── http/routes.ts                   # rotas Fastify
└── apps/web/              # React 19 + Vite
    └── src/
        ├── features/<domínio>/{components,hooks,api,lib}
        ├── components/ui/                    # shadcn (não editar à mão)
        ├── hooks/  lib/  routes/            # routes = TanStack Router (file-based)
```

## Regras do web (React)

- Componentes funcionais, sem `React.FC`; props tipadas direto na função.
- Tratar loading, error e empty.
- kebab-case nos nomes de arquivo.
- **shadcn/ui como base** — adicionar via `pnpm dlx shadcn@latest add <componente>`; nunca reconstruir o que o shadcn cobre.
- **Base dos primitivos = Base UI (`@base-ui/react`), não mais Radix.** Código novo segue a API **base** (`render` em vez de `asChild`, `Select` com `items`, `multiple` em vez de `type`). Diferenças: [.agents/skills/shadcn/rules/base-vs-radix.md](.agents/skills/shadcn/rules/base-vs-radix.md). Estilo do registry: `base-vega` (`components.json`); Radix foi removido do projeto. Ao reinstalar com o CLI, conferir `import { cn } from "cn"` (reescrever p/ `@/lib/utils`) e bumps de `recharts`/`react-day-picker`.
- **Data fetching só via TanStack Query** (sem `fetch` direto no componente).
- Composição > proliferação de props booleanas.

## Testes

- **api**: vitest.
- **web**: vitest + `@testing-library/react` (introduzir onde faltar).
- Cada task carrega seus próprios testes (unit + integração).

## DB Rules

- Mudança de schema com dados no banco → `drizzle-kit push` (não `migrate`).

## Git

- Não rode `git reset` / `restore` / `clean` ou comandos destrutivos sem permissão explícita.
- Não commite durante a implementação — o usuário revisa e commita.

## Anti-padrões

1. Começar feature pelo `superpowers:brainstorming` em vez do `create-prd`.
2. Pular etapa do pipeline (techspec sem prd, tasks sem techspec).
3. Pular ativação de skill; ativar só uma quando o código toca vários domínios.
4. Esquecer a verificação (`pnpm check`: oxlint / oxfmt / tsc / vitest) antes de concluir.
5. Reintroduzir Biome/ESLint/Prettier: lint é oxlint e format é oxfmt, ambos na raiz.
6. Usar `npm` / `yarn` em vez de `pnpm`.
7. Editar skills em `.claude/skills` (é link) em vez de `.agents/skills/`.
8. Workarounds em vez de correção de causa raiz.
9. Commit durante implementação ou git destrutivo sem permissão.
