# Bugs — Fechamento manual, pagamento parcial e status da fatura

> Encontrados no QA de 2026-12-02 (Playwright, usuário de teste `qa-fatura@example.com`, cartão temporário já removido).
> Prioridade: Média → Baixa.

## BUG-02 — Excedente de pagamento parcial some quando o fechamento manual reduz a fatura

- **Severidade:** Média
- **Requisitos afetados:** RF-4, RF-10, RF-12 (consistência entre total da fatura, pagamentos e limite)
- **Componente:** api — `invoices` (close-invoice / realocação) e regra de pagamentos
- **Passos para reproduzir:**
  1. Fatura de dezembro aberta com R$ 4.200 (R$ 3.000 de compra feita hoje + R$ 1.200 de 30/11).
  2. Registrar pagamento parcial de R$ 1.500 (permitido, ≤ R$ 4.200).
  3. Fechar a fatura hoje: a compra de R$ 3.000 vai para janeiro; dezembro passa a ter bruto R$ 1.200.
- **Resultado obtido:** dezembro mostra "Total R$ 1.200,00 · pago antecipado R$ 1.500,00" e status **Paga** (A pagar R$ 0,00). Janeiro mostra **R$ 3.000,00** a pagar. O limite utilizado mostra R$ 2.700,00. Os R$ 300 pagos a mais não aparecem em lugar nenhum das faturas: a soma do que falta pagar (R$ 0 + R$ 3.000) ≠ limite utilizado (R$ 2.700).
- **Resultado esperado:** o excedente do pagamento sobre a nova fatura vira crédito da fatura seguinte (como nos bancos), ou o fechamento é bloqueado/avisado na prévia quando os pagamentos ficariam acima do novo total. Totais de fatura e limite devem ser consistentes.
- **Evidência:** `qa/05-fatura-fechada-manual.png`, `qa/06-janeiro-apos-fechamento.png`
- **Observação:** a mesma inconsistência pode ocorrer ao **excluir uma compra** de uma fatura com pagamentos (bruto cai abaixo dos pagamentos). A API já evita `netTotal` negativo, mas não realoca o excedente.

- **Status:** Corrigido (API e web); validação E2E da tela **pendente** (migração Base UI em andamento no web, ver nota no fim)
- **Decisão de produto:** o excedente vira crédito para a fatura seguinte, como fazem os bancos.
- **Correção aplicada:** o crédito é **derivado na leitura**, sem gravar nada. Os pagamentos que passam do total de uma fatura rolam para as seguintes (`utils/invoice-credit.ts`: `rollInvoiceCredits`/`invoiceBalanceFor`; `db/queries/invoices.ts#findInvoiceBalance`). Como nada é gravado, reabrir a fatura ou excluir uma compra continuam consistentes. O crédito é aplicado em:
  - `GET /invoice`: novos campos `creditIn`/`creditOut`; `netTotal`, status e `canAddPayment` passam a considerar o crédito;
  - validação de criar e editar pagamento;
  - status da lista de cartões (sidebar);
  - projeção: `carryPaymentsOverGross`; a parte excedente sai na data do pagamento e abate a fatura seguinte.
- **No web:** "crédito da fatura anterior R$ X" no total; "R$ X pagos a mais viram crédito na próxima fatura"; o teto de edição desconta o crédito.
- **Testes de regressão:**
  - `utils/invoice-credit.spec.ts` (7);
  - `invoices/application/use-cases/invoice-payments.spec.ts` (5 casos "credit carried…");
  - `income/domain/cashflow.spec.ts` (5 casos `carryPaymentsOverGross`) e `income/application/use-cases/use-cases.spec.ts` (projeção com crédito);
  - web: `total-amount.spec.tsx` (2) e `invoice-payments.spec.tsx` (1);
  - integração real com rollback (cenário exato do QA): dez paga com excedente de R$ 300 → jan R$ 2.700; limite usado = soma do que falta pagar; jan aceita no máximo R$ 2.700; reabrir desfaz o crédito.
- **Verificado via API no navegador** (usuário QA): dez `paid`, bruto 1.200, pago 1.500, `creditOut` 300; jan `open`, bruto 3.000, `creditIn` 300, líquido 2.700.

## BUG-03 — Mobile: rodapé do card de detalhe não quebra linha e corta "Fechar fatura"

- **Severidade:** Média
- **Requisitos afetados:** RF-1, RF-19, RF-21; PRD § Experiência do Usuário
- **Componente:** web — `components/details.tsx` (footer) + `components/invoice/invoice-status-summary.tsx`; container horizontal do `overview.tsx`
- **Passos para reproduzir:** viewport 390×844 → abrir o detalhe de um cartão com fatura aberta.
- **Resultado obtido:** o card de detalhe fica mais largo que a tela (o carrossel horizontal do overview dimensiona pelo conteúdo). O rodapé (badge + "Fecha em 11 dias (13/12)" + "Fechar fatura" + "Vence dia 20") fica numa linha só: o botão "Fechar fatura" aparece cortado e "Vence dia 20" fica fora da área visível; é preciso rolar horizontalmente.
- **Resultado esperado:** no mobile o card respeita a largura da tela e o rodapé quebra em linhas, com o botão inteiro visível e acionável (alvo de toque adequado).
- **Evidência:** `qa/08-mobile-detalhe.png`

- **Status:** Corrigido no código; validação visual **pendente** (migração Base UI em andamento)
- **Correção aplicada:** os slides do carrossel mobile em `overview.tsx` passaram a ter largura relativa à tela (`w-[calc(100vw-3rem)] max-w-md`, `lg:w-auto`), no lugar de `min-w-80`, que crescia com o conteúdo. Assim o rodapé quebra linha dentro do card.
- **Testes de regressão:** E2E 390px pendente.

## BUG-01 — Card de detalhe estica e cria vão vazio quando o "Total da Fatura" cresce

- **Severidade:** Baixa
- **Requisitos afetados:** PRD § Experiência do Usuário (visual)
- **Componente:** web — `components/overview.tsx` (grid com `*:h-full`) + `components/details.tsx`
- **Passos para reproduzir:** registrar um pagamento parcial (o card "Total da Fatura" ganha "A pagar", resumo, lista e botão).
- **Resultado obtido:** o card de detalhe acompanha a altura do card vizinho; o `CardContent` (`flex-1`) cresce e abre um vão grande entre a barra de limite e o rodapé com o status.
- **Resultado esperado:** o conteúdo do detalhe fica agrupado (rodapé logo após a barra de limite) ou o espaço extra é distribuído de forma intencional.
- **Evidência:** `qa/03-apos-pagamento-parcial.png` (desktop), `qa/08-mobile-detalhe.png` (mobile)

- **Status:** Corrigido no código; validação visual **pendente**
- **Correção aplicada:** o card de detalhe mantém altura natural (`lg:self-start`, sem `*:h-full`) em vez de esticar até a altura do "Total da Fatura".
- **Testes de regressão:** E2E desktop pendente.

---

## Nota — bugfix interrompido em 2026-12-02

1. **Migração Base UI em andamento.** Durante a validação E2E apareceu a migração de `web/src/components/ui/*`, `action-alert-dialog`, navegação e `close-invoice-dialog.tsx` para Base UI (`render` no lugar de `asChild`). Ela foi feita fora desta sessão. O bugfix parou de editar o web para não conflitar. Falta: rodar de novo `npx tsc -b`, `npx biome check` e `npx vitest run` no web depois da migração, e fazer a validação E2E de BUG-01/02/03.
2. **`tsx watch` sem recarregar.** O `tsx watch` da API não está detectando mudanças de arquivo neste ambiente. A API de dev precisou ser reiniciada para servir o código novo.
3. **Reformatação fora do escopo.** O `biome --write` desta correção também reformatou arquivos de `web/src/features/credit-card/components/` fora do escopo. Só formatação (quebra de linha); a maioria sem diferença de conteúdo em relação ao HEAD.
4. **Cartão de teste ainda no banco.** O cartão de teste `01a237de-e900-7b7c-811d-05ac16191cd8`, do usuário `qa-fatura@example.com`, continua lá com o cenário do BUG-02 (dezembro fechado manualmente). Fica para a validação E2E e deve ser removido depois.
