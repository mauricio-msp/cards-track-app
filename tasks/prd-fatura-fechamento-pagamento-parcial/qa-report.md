# Relatório de QA — Fechamento manual, pagamento parcial e status da fatura

## Resumo
- Data: 2026-12-02
- Status: **REPROVADO** (2 bugs de severidade Média abertos — ver `bugs.md`)
- Total de Requisitos: 21 (RF-1 a RF-21)
- Requisitos Atendidos: 19 integralmente; RF-10/RF-12 com falha de consistência (BUG-02); RF-1/RF-21 com falha de layout no mobile (BUG-03)
- Bugs Encontrados: 3 (0 Alta, 2 Média, 1 Baixa)

**Ambiente:** `pnpm dev` local (web :5173, api :3333). A API de dev estava servindo código antigo (o `tsx watch` deixou de recarregar depois que os links do `node_modules` quebraram na task 6) e foi reiniciada com autorização. Depois disso, o detalhe do cartão voltou a carregar sem erro. Testes de escrita feitos com o usuário `qa-fatura@example.com` (e-mail marcado como verificado direto no banco, porque o cadastro exige verificação) num cartão temporário (vence dia 20, fecha 7 dias antes) com o exemplo do PRD: R$ 3.000 (hoje) + R$ 1.200 (30/11) = R$ 4.200. O cartão foi removido no fim. Na conta real só houve leitura (sidebar e detalhe), sem screenshots.

## Requisitos Verificados
| ID | Requisito | Status | Evidência |
|----|-----------|--------|-----------|
| RF-1 | Fechar fatura atual a partir do detalhe | PASSOU (desktop) / FALHOU (mobile, BUG-03) | 04, 05, 08 |
| RF-2 | Data efetiva = data da ação | PASSOU | 04 ("fechada hoje (02/12)"), 05 ("Fechou em 02/12 · manual") |
| RF-3 | Compras da janela vão para a fatura seguinte | PASSOU | 05, 06 |
| RF-4 | Compras já lançadas na janela são realocadas | PASSOU (realocação) / ver BUG-02 (pagamento excedente) | 05, 06 |
| RF-5 | Vale só para aquela fatura | PASSOU | 06 (janeiro "Fecha em 42 dias (13/01)", regra padrão) |
| RF-6 | Reabrir devolve compras e data prevista | PASSOU | 07 |
| RF-7 | Confirmação mostra efeito | PASSOU | 04 (data efetiva, prevista, 1 compra afetada, prazo para reabrir) |
| RF-8 | Sem "fechar" em fatura já fechada | PASSOU | 05 (só "Reabrir"); conta real: fatura fechada pela regra → só "Ver fatura aberta" |
| RF-9 | Pagamento parcial na fatura aberta | PASSOU | 02, 03 |
| RF-10 | Total = compras − pagamentos | PASSOU / ver BUG-02 | 03 ("A pagar R$ 3.000,00") |
| RF-11 | Limite liberado na hora | PASSOU | 03 (R$ 4.200 → R$ 3.000), após excluir volta a R$ 4.200 |
| RF-12 | Vários pagamentos; soma ≤ total | PASSOU no registro/edição / FALHOU após fechamento (BUG-02) | 02 (bloqueio acima do restante) |
| RF-13 | Histórico de pagamentos | PASSOU | 03 (lista com data e valor) |
| RF-14 | Editar/excluir enquanto aberta | PASSOU | edição R$ 1.200 → R$ 1.500 (A pagar R$ 2.700); exclusão com confirmação |
| RF-15 | Não altera rateio | PASSOU | 03 ("Total por Pessoa" segue R$ 4.200) |
| RF-16 | Pagamentos visíveis (somente leitura) após fechar | PASSOU | 05 (sem editar/excluir/pagar) |
| RF-17 | Status Aberta/Fechada/Paga | PASSOU | 01, 05, 07; conta real "Fechada" |
| RF-18 | Regras de status | PASSOU | Aberta antes do fechamento; Paga com pagamentos ≥ total (05); Fechada pela regra (conta real) |
| RF-19 | Status no detalhe | PASSOU | 01 |
| RF-20 | Status na lista de cartões | PASSOU | sidebar: ícone muda (aberta → paga) com texto acessível "Fatura aberta/fechada" |
| RF-21 | "Fecha em X dias" / "Fechou em DD/MM · manual" | PASSOU (desktop) / parcial no mobile (BUG-03) | 01, 05 |

## Testes E2E Executados
| Fluxo | Resultado | Observações |
|-------|-----------|-------------|
| Detalhe com fatura aberta | PASSOU | Badge "Aberta", "Fecha em 11 dias (13/12)", botões "Fechar fatura" e "Pagar parte da fatura" |
| Pagamento acima do restante | PASSOU | Campo `invalid` + `alert` "Valor acima do restante da fatura (R$ 4.200,00)"; nada enviado |
| Pagamento parcial R$ 1.200 (exemplo do PRD) | PASSOU | A pagar R$ 3.000; limite R$ 3.000; toast "Limite liberado" |
| Editar pagamento para R$ 1.500 | PASSOU | Teto de edição R$ 4.200; A pagar R$ 2.700 |
| Prévia + cancelar com Esc | PASSOU | Foco volta para "Fechar fatura" |
| Fechar fatura | PASSOU / BUG-02 | Compra movida para janeiro; dez "Paga" com pagamento > total |
| Ver janeiro após fechamento | PASSOU / BUG-02 | Compra em janeiro (R$ 3.000), janeiro aberto e fechável; excedente de R$ 300 não refletido |
| Reabrir dezembro | PASSOU | Estado original restaurado; pagamento volta a ser editável |
| Excluir pagamento | PASSOU | Diálogo fecha, limite volta a R$ 4.200, foco vai para o total (não para o `<body>`) |
| Conta real (somente leitura) | PASSOU | Fatura fechada pela regra: "Fechada · Fechou em 25/11 · Ver fatura aberta" |
| Mobile 390px | FALHOU | BUG-03 |
| Projeção com pagamento parcial | NÃO TESTADO NO NAVEGADOR | Coberto por integração real (task 5); o usuário de teste não tinha membro da projeção configurado |
| Console / rede | PASSOU | 0 erros e 0 warnings no console; todas as chamadas de `/invoice` 2xx |

## Acessibilidade (WCAG 2.2)
| Verificação | Status | Observações |
|-------------|--------|-------------|
| Navegação por teclado | OK | Enter abre o diálogo; Esc fecha; foco inicial em "Cancelar" (seguro); foco devolvido ao gatilho ou ao total após excluir |
| Labels / alt text | OK | Status com ícone + texto; sidebar com texto `sr-only` + `title`; botões de ícone com `aria-label` descritivo ("Editar pagamento de R$ 1.200,00 em 02/12") |
| Contraste | OK | Badges nas variantes do tema; "A pagar R$ 0,00" deixa de ficar vermelho quando quitada |
| Labels em formulários | OK | "Valor pago" e "Data do pagamento" associados; erro exposto como `alert` e via `aria-describedby` |
| Alvo de toque (2.5.8) | NOK no mobile | Botão "Fechar fatura" cortado no viewport estreito (BUG-03) |

## Bugs Encontrados
| ID | Descrição | Severidade | Screenshot |
|----|-----------|------------|------------|
| BUG-02 | Excedente de pagamento parcial some quando o fechamento manual reduz a fatura (totais ≠ limite) | Média | qa/05, qa/06 |
| BUG-03 | Mobile: rodapé do detalhe não quebra linha e corta "Fechar fatura" | Média | qa/08 |
| BUG-01 | Card de detalhe estica e cria vão vazio quando o "Total da Fatura" cresce | Baixa | qa/03 |

## Conclusão
Os fluxos principais funcionam ponta a ponta no navegador: status, fechar, prévia, reabrir, pagamento parcial com o exemplo do PRD, editar, excluir, limite e rateio. Acessibilidade de teclado e leitor de tela está boa. O QA fica **REPROVADO** por dois pontos de severidade Média:
- **BUG-02:** inconsistência financeira quando o fechamento manual reduz uma fatura que já tinha pagamentos acima do novo total. É regra de negócio e precisa de decisão de produto: levar o excedente como crédito para a fatura seguinte ou bloquear/avisar o fechamento.
- **BUG-03:** layout quebrado no mobile.

Próximo passo: `/execute-bugfix fatura-fechamento-pagamento-parcial`.
