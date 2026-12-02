# Relatório de QA — Empréstimo no Cartão com Antecipação com Desconto

## Resumo
- Data: 2026-11-27
- Status: **REPROVADO** — pendências: BUG-01 (Média, acessibilidade do diálogo novo) e RF-7 parcial (edição de empréstimo depende do endpoint `PATCH /api/purchases/:pmId`, que nunca foi implementado — limitação registrada na techspec; decidir escopo).
- Total de Requisitos: 18
- Requisitos Atendidos: 17 (RF-7 parcial)
- Bugs Encontrados: 6 (1 Média, 5 Baixa — dos quais 3 pré-existentes)

Ambiente: `pnpm dev` (api 3333 / web 5173) com o código da feature; Postgres local `cardtrack_db`; Playwright MCP logado como Maurício Porfírio; cartão nubank `019c3396…` (modo `tail`). Parte dos fluxos foi exercitada na Task 6 (ver `6_task.md § Resultado`) e repetida/estendida aqui. Nenhum dado de teste remanescente: toda antecipação feita foi desfeita.

## Requisitos Verificados
| ID | Requisito | Status | Evidência |
|----|-----------|--------|-----------|
| RF-1 | Tipo Compra/Empréstimo no cadastro | PASSOU | Switch "Empréstimo no cartão" no formulário; `6-emprestimo-jan-2027.png` |
| RF-2 | Campos do empréstimo (prestação, qtd, 1ª data, membro) | PASSOU | Labels "Data da 1ª prestação", "valor da prestação"; 1 membro |
| RF-3 | Prestação fixa; total = prestação × qtd | PASSOU | Resumo "Total do empréstimo R$ 5.724,30 · 10 × R$ 572,43"; banco 10 × 57.243 |
| RF-4 | N-ésima prestação = 1ª + (N−1) meses, competência do cartão | PASSOU | Faturas 2027-01…2027-10 (venc. dia 2) |
| RF-5 | Soma ao total do membro e da fatura | PASSOU | Titular +R$ 5.724,30; fatura jan/2027 inclui R$ 572,43 |
| RF-6 | Identificação visual + busca | PASSOU | Badge "Empréstimo"; busca `?search=Empr` encontra |
| RF-7 | Mesmas ações (editar, excluir, antecipar, desfazer) | PARCIAL | Antecipar/desfazer/menu excluir OK; **Editar** abre form mas o endpoint de edição não existe (pré-existente) |
| RF-8 | Compras/assinaturas inalteradas | PASSOU | Modo compra: vários membros, "Detalhar parcelas", "Data da compra", "Total da compra" |
| RF-9 | Diálogo mostra soma cheia + "Valor pago" opcional | PASSOU | `6-dialogo-antecipacao-desconto.png` |
| RF-10 | Sem valor pago → valor cheio | PASSOU | Toast "2 parcela(s) antecipada(s) · R$ 1.144,86." sem desconto |
| RF-11 | Validação >0 e ≤ soma, no servidor | PASSOU (c/ BUG-02) | UI: alerta após blur, envio bloqueado (`qa-rf11-valor-acima.png`); API: 400 nos 3 casos |
| RF-12 | Fatura recebe exatamente o valor pago | PASSOU | 53.333 + 53.333 + 53.334 = 160.000 |
| RF-13 | Desconto registrado e exibido | PASSOU | "Antecipado com desconto de R$ 117,29"; `original_amount` gravado |
| RF-14 | Total do membro reflete valor pago | PASSOU | pm.amount 572.430 → 560.701 |
| RF-15 | Desfazer restaura valor original | PASSOU | Banco 100% restaurado; toast "R$ 1.717,29 devolvido(s)" |
| RF-16 | Valor pago vale para compras também | PASSOU | Compra "Neon": diálogo com "Valor pago" e "Desconto de R$ 400,14" (não confirmado) |
| RF-17 | Feedback com valor pago e desconto | PASSOU | Toast "… por R$ 1.600,00 · desconto de R$ 117,29." |
| RF-18 | Empréstimo Nubank cadastrado | PASSOU | Purchase `01a21d01-aeda-…` (ver `6_task.md`) |

## Testes E2E Executados
| Fluxo | Resultado | Observações |
|-------|-----------|-------------|
| Cadastrar empréstimo pela UI | PASSOU | Task 6; parcelado forçado, recorrência desabilitada |
| Ligar empréstimo com 2 membros selecionados | PASSOU | Mantém 1 membro, oculta "Detalhar parcelas" |
| Antecipar com desconto (3x, R$ 1.600) | PASSOU | Rateio exato; desconto exibido |
| Desfazer antecipação com desconto | PASSOU | Restauração exata confirmada no banco |
| Antecipar pelo valor cheio (2x) + desfazer | PASSOU | Sem texto de desconto |
| Valor pago acima da soma (UI) | PASSOU | Erro só após blur/submit; nenhuma request enviada |
| Validação no servidor (acima / baixo / negativo) | PASSOU | 400 em todos; mensagem crua no negativo (BUG-02) |
| Reabrir diálogo após fechar | PASSOU / FALHOU | Campo resetado ✅; foco não volta ao campo (BUG-01) |
| Layout mobile 390px | PASSOU (c/ BUG-03) | Sem overflow horizontal; título truncado |
| Console JS | PASSOU | 0 erros/avisos nos fluxos (3 erros apenas das chamadas 400 intencionais) |

## Acessibilidade (WCAG 2.2)
| Verificação | Status | Observações |
|-------------|--------|-------------|
| Navegação por teclado | NOK | Tab/Enter/Esc funcionam no diálogo; mas foco inicial vai ao menu ao reabrir (BUG-01, 2.4.3) |
| Labels / alt text | OK | Switch "Empréstimo no cartão" com nome acessível; badge com texto + ícone |
| Contraste | OK | Badge violeta segue paleta dos demais badges; tokens semânticos no diálogo |
| Labels em formulários | OK | "Valor pago (opcional)" associado; `aria-invalid` + `role=alert` no erro; `aria-describedby` para dica |

## Bugs Encontrados
| ID | Descrição | Severidade | Screenshot |
|----|-----------|------------|------------|
| BUG-01 | Foco não vai ao diálogo ao reabrir; menu de ações fica aberto por trás | Média | — (verificado via activeElement) |
| BUG-02 | Mensagem crua do Zod para `paidAmount` ≤ 0 na API | Baixa | — |
| BUG-03 | Título truncado no mobile ao lado dos badges | Baixa | `evidence/qa-mobile-item-emprestimo.png` |
| BUG-04 | "N restante(s)" errado após antecipar (pré-existente) | Baixa | — |
| BUG-05 | Esc no combobox fecha o diálogo de cadastro (pré-existente) | Baixa | — |
| BUG-06 | Diálogo de cadastro não fecha após salvar (pré-existente) | Baixa | — |

## Conclusão
Funcionalmente a feature está correta: cadastro de empréstimo, prestações nas faturas certas, isenção de limite, antecipação com desconto com rateio exato e desfazer com restauração integral — tudo verificado na UI e no banco. O status fica **REPROVADO** por dois pontos: (1) **BUG-01**, problema de foco no diálogo novo (acessibilidade, severidade Média) — corrigir via `execute-bugfix`; (2) **RF-7 parcial** — editar empréstimo não funciona porque a edição de compras nunca foi implementada na API; é preciso decidir se entra no escopo ou se o RF-7 é ajustado para excluir edição. Os bugs Baixa de origem `feature` (BUG-02, BUG-03) são correções pequenas; os pré-existentes (BUG-04–06) ficam a critério.

## Decisões pós-QA (2026-11-27)
- **RF-7:** ajustado no PRD — "editar" saiu do escopo (edição de lançamentos será feature própria). RF-7 passa a **PASSOU**.
- **Bugs:** corrigir todos (BUG-01 a BUG-06) via `execute-bugfix`. Após o bugfix, revalidar BUG-01 no navegador.

## Revalidação pós-bugfix (2026-11-27)
- BUG-01 a BUG-06 corrigidos e revalidados no navegador (ver `bugfix-report.md` e `bugs.md`).
- RF-7 ajustado no PRD → PASSOU. Todos os 18 RFs verificados e funcionando.
- **Status atualizado: APROVADO.** Pendência registrada fora do escopo: BUG-07 (pré-existente, Baixa).
