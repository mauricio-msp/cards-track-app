# Padrões de Código — card-track

Checklist de revisão. Código em inglês; artefato de review em PT-BR.

## Geral
- **Idioma**: todo código em inglês (variáveis, funções, tipos, comentários).
- **Sem `any`**: tipar de verdade; `unknown` + narrowing quando necessário.
- **Nomeação**: `camelCase` para funções/variáveis; `PascalCase` para tipos/componentes; `kebab-case` para arquivos/pastas.
- **Nomes claros**: sem abreviação obscura; função começa com verbo e faz uma coisa.
- **Constantes**: sem número mágico — nomeie.
- **Sem workaround**: correção de causa raiz.

## API (Fastify + Drizzle)
- Estrutura em fatias verticais: `api/src/modules/<entidade>/{application/use-cases/<nome>/, infra/<entidade>.repository.ts, http/routes.ts}`.
- Caso de uso não acessa o banco direto — passa pelo repository (`infra/`).
- Escopo por dono onde aplicável (ex.: `findById(id, userId)`).
- Validação de input (Zod) nas rotas.
- Mudança de schema com dados → `drizzle-kit push` (não migrate).

## Web (React 19 + Vite)
- Componentes funcionais, **sem `React.FC`**; props tipadas direto na função.
- Tratar **loading, error e empty**.
- **shadcn/ui como base** — não reconstruir o que o shadcn cobre; adicionar via `pnpm dlx shadcn@latest add`.
- **Data fetching só via TanStack Query** — sem `fetch` direto no componente; tudo em hooks de query/mutation.
- Forms: react-hook-form + resolver Zod.
- Composição > proliferação de props booleanas.
- `ScrollArea` horizontal: spacer `after:` no flex container.

## Testes
- Cada task traz seus testes (unit + integração).
- API: vitest. Web: vitest + `@testing-library/react`.
- Cobrir os RFs e casos extremos citados no PRD/Techspec.

## Verificação (rodar antes de aprovar)
- Web: `npx tsc -b` · `npx biome check src` · `npx vitest run`
- API: `npx vitest`
- Lembrete: o script `lint` do `web/package.json` está stale (eslint); o linter real é **Biome**.
