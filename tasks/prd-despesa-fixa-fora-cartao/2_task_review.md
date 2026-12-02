# Review — Task 2.0 Módulo API fixed-expenses

> Task: `tasks/prd-despesa-fixa-fora-cartao/2_task.md`

## Veredito
**APROVADO COM OBSERVAÇÕES**

## Resumo
A task entrega o módulo vertical `api/src/modules/fixed-expenses/` completo: 8 endpoints da Techspec com DTOs zod e mensagens PT-BR, verificação de posse por usuário em todos os use cases, a transação na atualização de parcela com propagação de estimativa e o registro em `app.ts`. A implementação segue fielmente o contrato da Techspec e o padrão dos módulos vizinhos. Não há problemas críticos. As observações são de robustez de contrato e de cobertura de testes, nenhuma bloqueante.

## Verificação
- Typecheck (`npx tsc --noEmit` em `api/`): OK (exit 0)
- Lint (`npx biome check src/modules/fixed-expenses`): OK, 29 arquivos sem erros. O `src/app.ts` acusa erro de formatação só por fim de linha CRLF na cópia de trabalho (`core.autocrlf=true`; o arquivo em `HEAD` está em LF). Não é problema desta task.
- Testes (`npx vitest run` em `api/`): OK, 102 passando (14 arquivos). Só no módulo: 32 testes em 3 arquivos.
- Smoke test real no banco: reportado como OK pelo executor da task (não reexecutado nesta review).

## Issues

### 🔴 Críticos
Nenhum.

### 🟠 Maiores
Nenhum.

### 🟡 Menores

1. **O contrato do repositório não corresponde à implementação de `updateInstallment`.**
   `infra/fixed-expenses.repository.ts:120-135`. A interface recebe `propagation: { number; amount }[]`, ou seja, um valor por parcela. A implementação usa só `propagation[0].amount` para todas. Hoje isso funciona porque `propagateEstimate` sempre devolve o mesmo valor, mas o tipo promete algo que o repositório não cumpre. Se outro chamador passar valores diferentes por parcela, eles serão ignorados sem nenhum aviso. Sugestão: deixar o tipo descrever o que realmente acontece.
   ```ts
   updateInstallment(
     fixedExpenseId: string,
     number: number,
     patch: InstallmentPatch,
     propagation: { numbers: number[]; amount: number } | null,
   ): Promise<void>
   ```

2. **A propagação é calculada fora da transação.**
   `update-fixed-expense-installment.use-case.ts:24-36` lê o snapshot das parcelas. Depois, `updateInstallment` abre a transação. O guarda `isEstimated = true` no `WHERE` (repository:128) já impede sobrescrever uma parcela confirmada no meio do caminho, o que é bom. Ainda assim, se duas confirmações concorrentes acontecerem, as estimadas depois da segunda confirmada podem receber o valor da primeira. Para um app de um usuário só, o risco é baixíssimo. Fica registrado. Se quiser robustez total, mova a leitura das parcelas para dentro da transação, usando `SELECT ... FOR UPDATE` ou recalculando a faixa no próprio `tx`.

3. **Parcelas estimadas que já foram pagas também mudam de valor na propagação.**
   `propagateEstimate` (domain) e o `WHERE` (repository:126-134) não consideram `paidAt`. Exemplo: a parcela 5 foi paga ainda estimada. Depois, o usuário confirma o valor da 3. A 5 passa a mostrar o valor da 3, e o `paidAmount` histórico muda. Isso segue a letra do RF-8, mas talvez não seja o que se espera. Sugestão: decidir com o produto. Uma opção é não propagar para parcelas com `paidAt != null`. Outra é marcar como confirmada a parcela paga, com o valor dela, no momento do pagamento.

4. **O `firstDueDate` informado é substituído pelo `dueDay` sem aviso, e datas impossíveis passam na validação.**
   - `create-fixed-expense.use-case.ts:21-22`: com `firstDueDate = 2026-01-20` e `dueDay = 7`, a primeira parcela vence em `2026-01-07`, antes da data que o usuário digitou. O comportamento é intencional e tem teste (`use-cases.spec.ts:88`), mas é bom garantir que o form do web (task 3) deixe isso visível na prévia.
   - `http/dto/fixed-expenses.dto.ts:6`: `Date.parse('2026-02-31T00:00:00Z')` não dá `NaN` no V8 (a data vira 3 de março). Por isso `2026-02-31` passa como "válida". O impacto é nulo hoje, já que o dia é descartado na normalização, mas o refine não valida o que promete. Sugestão:
   ```ts
   .refine(value => new Date(`${value}T00:00:00Z`).toISOString().startsWith(value), 'Data inválida')
   ```

5. **Erros de validação de params e query aparecem em inglês.**
   `http/routes.ts`: só as rotas com body (POST, PATCH) usam `schemaErrorFormatter`. Em GET `/:id`, DELETE, `pay-overdue` e `members/:memberId`, um UUID ou `month` inválido devolve a mensagem padrão do Fastify (por exemplo, `params/id Invalid UUID`), fora do padrão de mensagens PT-BR. Sugestão: aplicar `schemaErrorFormatter` a todas as rotas e dar mensagens PT-BR aos schemas de params e query, como `z.string().uuid('Despesa inválida')`.

6. **`update` e `delete` do repositório não filtram pelo dono.**
   `infra/fixed-expenses.repository.ts:93-99` filtra só por `id`. A posse é verificada antes, no use case (`findByIdAndUser`), então não há falha explorável. O checklist do projeto pede escopo por dono onde aplicável. Incluir `eq(fixedExpenses.userId, userId)` no `WHERE` dá defesa em profundidade sem custo.

7. **Há lacunas pequenas de teste.**
   - `use-cases.spec.ts:108-126`: o teste "ownership checks" não cobre `UpdateFixedExpenseInstallmentUseCase` nem `GetMemberFixedExpensesUseCase`. Este último filtra por `userId` na query, então vale um teste confirmando que o `userId` chega ao repositório.
   - `routes.spec.ts`: falta o caso PATCH `/api/fixed-expenses/:id` com body vazio, que deve dar 400 com "Informe ao menos um campo para atualizar".
   - Não há teste de integração do repositório. Isso é aceitável pela Techspec, e o smoke test no banco cobriu esse ponto.

8. **Há uma ordenação redundante.**
   `get-fixed-expense.use-case.ts:21-24` reordena as parcelas, mas `attachInstallments` já faz `orderBy(asc(number))`. É inofensivo. Pode ser mantido como garantia ou removido.

9. **O teste de rotas usa `as never`.**
   `routes.spec.ts:43` faz o cast dos controllers mock com `as never`. Funciona, mas esconde quebras de assinatura. Sugestão: tipar os mocks com `Parameters<typeof fixedExpensesRoutes>[0]` e fazer o cast de cada `handle` com `vi.fn<...>()`.

### 🟢 Positivos
- **Estrutura igual à da Techspec:** `domain/`, `application/use-cases/<nome>/`, `infra/`, `http/{routes,dto,controllers}` e `index.ts` com o wiring. Segue o padrão de `subscriptions`.
- **Posse verificada em todo use case.** A validação de membro (`findOwnedActiveMember`) checa `userId` e `deletedAt IS NULL`, mais estrita que `subscriptions`, como pedia a Techspec. A troca de membro no PATCH também é validada.
- **O erro de domínio vira HTTP num só lugar** (`handle-fixed-expense-error.ts`), que trata `unknown` com narrowing, registra no log os erros inesperados e devolve 500 genérico. Os controllers ficam enxutos.
- **Criação e atualização de parcela rodam em transação.** O `WHERE isEstimated = true` na propagação protege as confirmadas mesmo que o snapshot esteja desatualizado.
- **Relógio injetável** (`now: () => Date`) nos use cases que dependem de data. Os testes ficam determinísticos.
- **Re-marcar como paga preserva o `paidAt` original** (`update-fixed-expense-installment.use-case.ts:40-41`), com teste próprio.
- **`schemaErrorFormatter`** expõe a mensagem PT-BR do DTO sem o prefixo `body/<campo>`, e há teste cobrindo cada regra de validação.
- **Sem `any`, sem número mágico relevante, código em inglês, arquivos em kebab-case.**
- **`attachInstallments` evita N+1:** busca as parcelas de todas as despesas numa query só, com `inArray`.

## Próximo passo
Pode seguir para as tasks web (3–5). Os itens menores são opcionais, mas recomendo resolver antes do review da branch:
- o item 1 (contrato do repositório);
- o item 5 (mensagens PT-BR em params), que afeta o que o web mostra em erro;
- e levar o item 3 (propagação em parcela paga) como decisão de produto.
