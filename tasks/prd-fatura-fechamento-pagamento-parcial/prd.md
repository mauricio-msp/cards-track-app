# PRD — Fechamento manual, pagamento parcial e status da fatura

## Visão Geral

Hoje o card-track calcula o fechamento da fatura apenas pela regra fixa do cartão (`closingOffsetDays` antes do vencimento). Na prática, bancos às vezes fecham a fatura antes do previsto, e o app continua alocando compras na fatura errada. Além disso, não há como registrar um pagamento antecipado parcial (ex.: fatura em R$ 4.200, pago R$ 1.200 antes do fechamento → fatura fica R$ 3.000 e o limite é liberado), e não existe indicação visual de que uma fatura está aberta, fechada ou paga — algo que todo app de banco mostra.

Esta funcionalidade é para o titular do cartão, que usa o app para acompanhar faturas, limite e rateio entre membros. O valor é manter o app fiel ao que o banco mostra: fatura correta, limite correto e status claro.

## Objetivos

- O total da fatura exibido no app bate com o do banco após fechamento antecipado ou pagamento parcial (zero divergência nos casos cobertos).
- O limite disponível reflete imediatamente pagamentos parciais registrados.
- O usuário identifica, sem abrir detalhes, se a fatura atual de cada cartão está aberta, fechada ou paga.
- Fechar ou reabrir uma fatura leva no máximo 2 interações (ação + confirmação).

## Histórias de Usuário

- Como titular, quero fechar manualmente a fatura atual quando o banco fechou antes do previsto, para que compras novas caiam na fatura seguinte, como no banco.
- Como titular, quero reabrir uma fatura fechada por engano, para que as compras voltem à fatura original.
- Como titular, quero registrar um pagamento antecipado parcial na fatura aberta, para que o total a pagar diminua e meu limite seja liberado.
- Como titular, quero registrar mais de um pagamento parcial e corrigir/excluir um lançado errado, para manter o histórico fiel.
- Como titular, quero ver na lista de cartões e no detalhe se a fatura está aberta, fechada ou paga, e quando fecha/fechou, para saber se uma compra nova entra nesta fatura ou na próxima.

**Casos extremos**
- Compra lançada com data entre o fechamento manual e o fechamento previsto, antes ou depois do fechamento manual ser feito.
- Reabrir fatura depois de compras terem sido realocadas para a próxima.
- Pagamentos parciais que somam o total da fatura (ou mais).
- Fatura aberta sem compras.
- Compras parceladas e assinaturas cuja parcela cai no intervalo afetado pelo fechamento manual.

## Funcionalidades Principais

### 1. Fechamento manual da fatura

Permite ao titular encerrar a fatura corrente antes da data prevista. Importa porque a alocação de compras por competência depende da data de fechamento; sem isso, compras ficam na fatura errada.

- **RF-1**: O usuário pode fechar manualmente a fatura atual (aberta) de um cartão a partir do detalhe do cartão.
- **RF-2**: A data efetiva de fechamento manual é a data em que a ação é realizada.
- **RF-3**: Após o fechamento manual, compras com data a partir do fechamento efetivo e até o fechamento previsto passam a pertencer à fatura seguinte.
- **RF-4**: Compras já lançadas nesse intervalo no momento do fechamento são realocadas para a fatura seguinte (incluindo a parcela correspondente de compras parceladas e assinaturas).
- **RF-5**: O fechamento manual vale apenas para aquela fatura; as faturas seguintes continuam seguindo a regra padrão do cartão.
- **RF-6**: O usuário pode reabrir uma fatura fechada manualmente; ao reabrir, as compras realocadas pelo fechamento voltam à fatura original e o fechamento volta à data prevista.
- **RF-7**: Fechar e reabrir exigem confirmação explícita, informando o efeito (quantidade de compras afetadas, quando houver).
- **RF-8**: Fatura já fechada pela regra padrão (data prevista passou) não exibe a ação de fechar manualmente.

### 2. Pagamento parcial antecipado

Permite registrar pagamentos que abatem o total da fatura antes do fechamento. Importa porque o banco libera limite e reduz a fatura imediatamente.

- **RF-9**: O usuário pode registrar um pagamento parcial (valor e data) em uma fatura **aberta**.
- **RF-10**: O total a pagar da fatura passa a ser: total das compras − soma dos pagamentos parciais.
- **RF-11**: O limite disponível do cartão aumenta imediatamente no valor do pagamento parcial.
- **RF-12**: Uma fatura pode ter vários pagamentos parciais; a soma não pode ultrapassar o total da fatura no momento do registro.
- **RF-13**: O usuário vê o histórico de pagamentos parciais da fatura (data e valor).
- **RF-14**: O usuário pode editar o valor/data ou excluir um pagamento parcial enquanto a fatura estiver aberta; total e limite se ajustam.
- **RF-15**: Pagamentos parciais não alteram o rateio entre membros: o que cada membro deve permanece o mesmo (é um abatimento do titular junto ao banco).
- **RF-16**: Pagamentos parciais registrados permanecem visíveis (somente leitura) após a fatura fechar.

### 3. Indicador de status da fatura

Mostra o estado da fatura de forma clara, como em apps de banco.

- **RF-17**: Cada fatura tem um status exibível: **Aberta**, **Fechada** ou **Paga**.
- **RF-18**: Fatura é **Fechada** quando a data de fechamento (prevista ou manual) passou; **Paga** quando quitada pelos critérios de pagamento já existentes no app; senão **Aberta**.
- **RF-19**: O detalhe do cartão exibe o status da fatura atual/selecionada.
- **RF-20**: A lista de cartões (overview) exibe o status da fatura atual de cada cartão.
- **RF-21**: O app exibe a data de fechamento: "Fecha em X dias (DD/MM)" para aberta e "Fechou em DD/MM" para fechada, indicando quando o fechamento foi manual.

## Experiência do Usuário

- **Fechar fatura**: ação no detalhe do cartão, junto ao status da fatura atual → diálogo de confirmação mostrando data efetiva e compras afetadas → status muda para Fechada.
- **Reabrir**: na fatura fechada manualmente, ação "Reabrir" → confirmação → volta para Aberta.
- **Pagamento parcial**: ação "Pagar parte da fatura" na fatura aberta → informar valor (pré-preenchido vazio, máscara em BRL) e data (padrão hoje) → total e limite atualizados. Lista de pagamentos com editar/excluir.
- **Status**: badge com texto + cor (não só cor) — Aberta, Fechada, Paga — consistente entre overview e detalhe.
- **Acessibilidade**: status comunicado por texto (não apenas cor); diálogos com foco gerenciado e acionáveis por teclado; valores monetários anunciados por leitores de tela; contraste WCAG AA.
- Estados de loading, erro e vazio tratados em todas as novas telas/ações.

## Restrições Técnicas de Alto Nível

- Deve conviver com as regras existentes de competência de fatura, antecipação de parcelas (modos gap/tail, reconcile) e assinaturas, sem regressão.
- Faturas, rateio de membros e pagamentos de membros existentes não podem ser corrompidos; mudança de schema aplicada com dados no banco.
- Valores monetários em centavos, como o resto do app.
- Dados financeiros pessoais: acessíveis apenas ao dono do cartão.

## Fora de Escopo

- Informar data de fechamento manual diferente de hoje (data retroativa/futura).
- Ajustar automaticamente o dia de fechamento padrão do cartão a partir de fechamentos manuais.
- Pagamento parcial em fatura fechada (após o fechamento, antes do vencimento).
- Status "Vencida" e alertas/notificações de fechamento ou vencimento.
- Rateio do pagamento parcial entre membros.
- Integração com bancos/Open Finance para detectar fechamento automaticamente.
- Seletor de mês exibindo status por competência.
