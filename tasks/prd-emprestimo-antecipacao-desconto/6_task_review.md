# Review — Task 6.0 Cadastro do empréstimo Nubank + verificação ponta a ponta

> Task: `tasks/prd-emprestimo-antecipacao-desconto/6_task.md`

## Veredito
**APROVADO COM OBSERVAÇÕES**

## Resumo
É uma task de operação de dados e verificação, sem código novo. O empréstimo real foi cadastrado pela UI, a antecipação com desconto e o desfazer foram exercitados nele mesmo e revertidos, e conferi no banco, só com leitura, que o estado final é exatamente o esperado. Não há crítico nem maior atribuível a esta task. As observações tratam de lacunas de registro (Biome fora do relatório da suíte, ambiguidade entre competência e vencimento) e de um defeito de exibição que já existia antes da feature.

Escopo revisado: o registro "Resultado (2026-11-27)" do `6_task.md`, as evidências em `evidence/`, o estado no banco e a origem do "9 restante(s)". O diff das tasks 1.0 a 5.0 já foi revisado nos respectivos `*_task_review.md` e ficou fora daqui.

## Verificação
- Typecheck web (`npx tsc -b`): falha, mas só com os erros que já existiam em arquivos que não foram modificados (`update-purchase-form.tsx:63`, `use-update-purchase-form.ts:71,164`, `subscriptions-card.tsx:43,46`). Nenhum deles está no working tree desta feature. Nenhum erro novo.
- Lint web (`npx biome check src`): falha global, com 122 erros e 14 warnings que já existiam (formatação/CRLF em arquivos fora da feature, como o `SignupForm`). Os 12 arquivos novos da feature (`loan-card.tsx`, `anticipate-dialog.tsx`, `lib/`, `use-revert-anticipation.ts`, `revert-anticipation.ts`) passam limpos.
- Testes web (`npx vitest run`): OK, 22/22.
- Testes api (`npx vitest run`): 60/61. A falha é `get-invoice-payment-summary.use-case.spec.ts:83` (`isLate` esperado `null`, recebido `true`). O spec fixa o período em 05/2026 e depende de `new Date()`. Já existia antes, não tem relação com a feature e já estava registrada no `6_task.md`.

> Pela regra da skill, falha de typecheck ou de teste é crítica. Aqui nenhuma é atribuível a esta task, porque a task não altera código e todas as falhas já existiam. Por isso ficam como observação, sem bloquear. Ver o Maior #1.

### Conferência no banco (somente leitura)
Usei o script temporário `api/src/__review.tmp.ts`, só com `SELECT`, e apaguei o arquivo depois.

| Item | Esperado | Encontrado |
| --- | --- | --- |
| purchase `01a21d01-aeda-70cb-a982-49376eacf094` | `kind='loan'`, `purchaseDate=2026-12-21`, 10x | `kind: "loan"`, `purchaseDate: "2026-12-21"`, `installmentsCount: 10`, descrição "Empréstimo pessoal Nubank", categoria "Emprestimos", cartão `019c3396-…43ca` ✅ |
| purchase_member `01a21d01-aede-7efe-a5c8-909ca4f12cd1` | amount 572430 | `amount: 572430`, `installmentAmount: 57243`, membro `019c28dd-…9099` (Titular), `start 1 / end 10`, `anticipatedAt: null`, `anticipateFromInstallment: null` ✅ |
| installments | 10 × 57243 em 2027-01..2027-10 | números 1..10, todos `57243`, faturas `year 2027 / month 0..9` (mês 0-indexado = jan..out) ✅ |
| `original_amount` / `anticipated_at` | nulos | todos `null` ✅ |
| Duplicidade | 1 cadastro | 1 purchase com essa descrição ✅ |
| Resíduo de teste | nenhum | 0 parcelas com `original_amount` não nulo ou `anticipated_at` dos últimos 3 dias no cartão Nubank ✅ |

### Aderência ao RF-18 e ao critério de conclusão
- **RF-18**: atendido. O cadastro foi pelo fluxo RF-1/RF-2 (formulário em modo empréstimo, `POST /api/purchases` com `kind: "loan"`). Foram 10 × R$ 572,43 com 1ª prestação em 21/12/2026, no membro dono. A evidência `6-emprestimo-jan-2027.png` mostra a 1ª prestação na tela de **"Competência: Dezembro/2026"**, que bate com o texto do PRD ("faturas de dezembro/2026 em diante, conforme a competência do cartão Nubank"). No banco essa fatura é a `2027/0`, com vencimento em 02/01/2027.
- **Objetivos do PRD**: o total do membro subiu +R$ 5.724,30 e o limite usado ficou inalterado (R$ 33.661,46). Isso é coerente com o filtro `kind = 'purchase'` em `findTotalAmountUsed` e com o badge "Empréstimo" visível.
- **Critério "cadastrado e conferido nas faturas, sem antecipação de teste remanescente"**: atendido e confirmado no banco.
- **Critério "todos os checks verdes"**: atendido em relação à baseline (nenhuma regressão), mas não ao pé da letra. Ver o Maior #1.

## Issues

### 🔴 Críticos
Nenhum.

### 🟠 Maiores
1. **O relatório da suíte (6.5) está incompleto e o critério "todos os checks verdes" não vale ao pé da letra.** O `6_task.md` (seção 6.5) não registra o `npx biome check src`, que é um dos comandos de `techspec.md § Comandos de Verificação`. O Biome global falha com 122 erros (todos de antes da feature), o api vitest tem 1 falha e o `tsc -b` web tem 5 erros, todos de antes da feature. Na prática "verde" quer dizer "sem regressão", e isso precisa estar escrito.
   **Correção:** acrescentar à seção 6.5 a linha "web: Biome limpo nos arquivos da feature; `biome check src` global com 122 erros pré-existentes fora do escopo". Também reescrever o critério como "sem regressões em relação à baseline", ou abrir uma task de higiene para zerar a baseline: o spec dependente de data deveria usar `vi.useFakeTimers()`/`vi.setSystemTime(...)`, e o resto pede `biome check --write` + correção dos 3 arquivos TS.

### 🟡 Menores
1. **Ambiguidade entre competência e vencimento no registro.** O `6_task.md` diz "faturas 2027-01 … 2027-10 (vencimento dia 2)", enquanto a UI e o RF-18 falam em competência Dezembro/2026 … Setembro/2027. Os dois estão certos, mas em eixos diferentes. Vale uma frase explicando que a fatura `2027/0` (vencimento 02/01/2027) aparece na UI como "Competência: Dezembro/2026". Assim o QA não lê um como divergência do outro.
2. **"9 restante(s)" após antecipar. Não é regressão desta feature: vem de antes, e a contagem está errada.** Análise:
   - `api/src/modules/cards/infra/cards.repository.ts:356-363` calcula `elapsed = computeElapsedInstallments({ minNonAnticipated, minAll, anticipatedEarlierCount })` e `remaining = installmentsCount - elapsed`.
   - Na fatura de jan/2027, depois de antecipar 3 parcelas em modo `tail`, as linhas são a #1 natural e as #8, #9 e #10 antecipadas. Daí vêm `minNonAnticipated = 1` e `anticipatedEarlierCount = 0` (as antecipadas estão na própria fatura, não numa anterior). O resultado é `elapsed = 1` e `remaining = 9`.
   - A fórmula `elapsed = minNonAnticipated ?? minAll; remaining = count - elapsed` foi restaurada de propósito no commit `92e1fc6` ("restore installment display semantics"), que é anterior a esta feature. `computeElapsedInstallments` (`api/src/utils/installment-progress.ts`) só **soma** as parcelas antecipadas em fatura anterior e não muda nada neste cenário. Esta feature (desconto/empréstimo) mexeu só em `anticipationDiscount` e `kind` nesse método.
   - Mesmo assim, "3x consolidadas · 9 restante(s)" (`web/src/features/credit-card/components/purchases/purchases-item.tsx:275`) dá a entender 12 parcelas. Depois desta fatura restam de fato 6 (#2..#7).
   - **Recomendação:** registrar no `bugs.md` durante o `execute-qa`, com severidade baixa e fora do escopo da feature. Correção sugerida: descontar as antecipadas presentes na fatura vista, aplicando o mesmo ajuste no read-model de `members.repository.ts` para manter os dois em paridade:
     ```ts
     group.remainingInstallments = Math.max(
       group.installmentsCount - group.elapsedInstallments - (group.anticipatedInstallmentsCount ?? 0),
       0,
     )
     ```
     (com teste em `installment-progress.spec.ts`, de preferência extraindo `computeRemainingInstallments`).
3. **As outras "Observações para o QA" também vêm de antes da feature e estão bem classificadas.** São elas: o diálogo "Adicionar despesa" continua aberto depois de salvar, e Escape no combobox de membros fecha o Dialog inteiro (provável propagação de `Escape` do popover no Dialog legado). Também devem ir para o `bugs.md` como baixa.
4. **A 6.4 rodou no empréstimo real, não em lançamento de teste.** A subtarefa permite isso ("ou desfazendo em seguida") e o banco confirma a restauração completa. Como prática, fica a ressalva de que um teste num registro real depende do desfazer estar correto. Aqui funcionou, e ainda serviu de prova ponta a ponta do revert.

### 🟢 Positivos
- O registro é minucioso e verificável: IDs, valores em centavos, estado antes e depois do limite e do total do membro, e a distribuição dos centavos na antecipação (53.333/53.333/53.334 = 160.000). O `purchase_members.amount` de 560.701 = 572.430 − 11.729 bate com o desconto.
- O desfazer foi validado no nível do banco e não só pela UI, e o estado final confere linha a linha com o que verifiquei.
- O alvo foi confirmado de antemão (usuário e cartão corretos, com o homônimo identificado e descartado), o que evitou cadastro no Nubank errado.
- As evidências em screenshot cobrem o badge, o "1/10x", o "Total: R$ 5.724,30" e o diálogo com o "Desconto de R$ 117,29" calculado ao vivo.
- As falhas que já existiam foram identificadas e separadas honestamente das regressões.

## Próximo passo
Pode seguir para o `execute-qa`. Antes, ou junto, completar a seção 6.5 do `6_task.md` com o resultado do Biome e com a nota de baseline (Maior #1). No QA, registrar no `bugs.md` o "N restante(s)" que ignora as parcelas antecipadas na fatura vista (Menor #2) e os dois comportamentos de Dialog que já existiam (Menor #3), todos com severidade baixa e marcados como anteriores à feature.
