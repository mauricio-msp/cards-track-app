# PRD — Despesa Fixa Fora de Cartão

## Visão Geral

Hoje o card-track só registra gastos vinculados a um cartão de crédito (compras, empréstimos e assinaturas exigem cartão). Despesas parceladas pagas fora do cartão — financiamentos, consórcios, boletos recorrentes — ficam de fora, e o usuário perde a visão completa do seu comprometimento financeiro mensal.

Esta funcionalidade permite cadastrar uma **despesa fixa parcelada sem cartão**, com valores que podem variar mês a mês (ex.: parcelas corrigidas pela Selic), acompanhar o cronograma de parcelas (pagas, pendentes, estimadas) e ver a parcela do mês na **aba do membro**, junto dos cards dos cartões.

Caso real que motiva a feature: financiamento de 37 parcelas, vencimento todo dia 7, de 07/01/2026 a 07/01/2029, com valores de R$ 2.070,00 (jan/26) a R$ 2.080,84 (nov/26) e valores futuros ainda desconhecidos.

## Objetivos

- Permitir registrar 100% das despesas parceladas fora de cartão que o usuário quer controlar.
- Cadastrar o caso real (37 parcelas, 11 valores conhecidos) em menos de 3 minutos.
- Exibir, para qualquer mês, quanto já foi pago, quanto falta (estimado) e quantas parcelas restam.
- Ver a parcela do mês de cada despesa fixa na aba do membro, sem sair da tela onde já acompanha os cartões.

## Histórias de Usuário

- Como usuário, quero cadastrar um financiamento com 37 parcelas mensais no dia 7, para acompanhar meu compromisso até o fim.
- Como usuário, quero informar o valor real de cada parcela quando o boleto chegar, porque o valor muda todo mês.
- Como usuário, quero que parcelas futuras sem valor real usem uma estimativa, para ter noção do saldo restante.
- Como usuário, quero marcar parcelas como pagas (inclusive várias de uma vez), para saber o que já quitei.
- Como usuário, quero ver na aba do membro a parcela do mês da despesa fixa junto com os cards dos cartões, para enxergar tudo que vence no mês.

**Casos extremos**
- Despesa cadastrada com início no passado (parcelas já vencidas).
- Parcela futura editada para um valor real fora de ordem (ex.: dez/26 confirmado antes de nov/26).
- Mês sem parcela (antes do início ou depois do fim) → a despesa não aparece na aba do membro naquele mês.
- Membro excluído → despesas do membro deixam de aparecer.

## Funcionalidades Principais

### 1. Cadastro de despesa fixa
Registrar a despesa e gerar seu cronograma completo.

- **RF-1**: O usuário cadastra uma despesa fixa com: nome, membro responsável (um único, sem rateio), dia de vencimento (1–31), data da primeira parcela, quantidade total de parcelas (1–480) e valor inicial da parcela.
- **RF-2**: Ao cadastrar, o sistema gera todas as parcelas, uma por mês a partir da primeira, cada uma com número (1..N), data de vencimento e valor.
- **RF-3**: Quando o dia de vencimento não existe no mês (ex.: 31 em fevereiro), a parcela vence no último dia do mês.
- **RF-1b (início sem data)**: A data da 1ª parcela é opcional. Parcelada: o usuário informa **quantas parcelas já pagou**; o sistema assume pagamentos em dia (a última paga é o vencimento mais recente até hoje), calcula a 1ª parcela e já marca as pagas. Recorrente: começa no próximo vencimento a partir de hoje. Em ambos, a data exata pode ser informada como alternativa, e a prévia mostra 1ª/última parcela.
- **RF-1a (recorrente)**: Além da despesa parcelada, o usuário cadastra despesa **recorrente sem fim** (internet, aluguel, plano): nome, membro, dia de vencimento, primeiro vencimento e valor mensal. O sistema gera os meses à frente automaticamente (horizonte de 12 meses, estendido sob demanda — inclusive para a projeção de salário). Editar o valor de um mês aplica o novo valor **daquele mês em diante** (parcelas não pagas); meses já pagos não mudam. O usuário pode **encerrar** a recorrente escolhendo o último vencimento a manter; os vencimentos posteriores não pagos são removidos.
- **RF-4**: A despesa não é vinculada a cartão, fatura nem limite, e não afeta nenhum cálculo de cartão existente.

### 2. Valores variáveis por parcela
Cada parcela tem valor próprio, editável.

- **RF-5**: Cada parcela possui um estado de valor: **confirmado** (valor real informado) ou **estimado**.
- **RF-6**: Na criação, todas as parcelas recebem o valor inicial; a primeira fica confirmada e as demais estimadas.
- **RF-7**: O usuário pode editar o valor de qualquer parcela individualmente; ao salvar, ela passa a confirmada.
- **RF-8**: Ao confirmar o valor de uma parcela, as parcelas **estimadas posteriores**, até a próxima parcela já confirmada, passam a usar esse valor como estimativa (último valor conhecido). Parcelas confirmadas nunca são alteradas automaticamente.
- **RF-9**: O usuário pode editar a despesa (nome, membro). Alterar quantidade de parcelas, dia ou data de início fica fora do escopo desta versão.

### 3. Controle de pagamento
- **RF-10**: Cada parcela tem status pago/pendente; o usuário pode marcar e desmarcar como paga.
- **RF-11**: O usuário pode marcar em lote como pagas todas as parcelas vencidas até hoje.
- **RF-12**: Para cada despesa, o sistema exibe: parcelas pagas/total (ex.: 11/37), total pago, saldo restante (soma das pendentes, incluindo estimadas, sinalizado como estimado quando houver estimativa) e próxima parcela (data e valor).

### 4. Tela de despesas fixas
- **RF-13**: Tela própria lista as despesas fixas do usuário com o resumo do RF-12.
- **RF-14**: Ao abrir uma despesa, o usuário vê o cronograma completo com número, vencimento, valor, estado (confirmado/estimado) e status (pago/pendente), podendo editar valor e status ali.
- **RF-15**: O usuário pode excluir uma despesa fixa (com confirmação); suas parcelas são removidas junto.

### 5. Exibição na aba do membro
- **RF-16**: Na aba do membro (área autenticada), cada despesa fixa do membro aparece como um card adicional ao lado dos cards de cartão, mostrando a parcela com vencimento no mês selecionado no filtro da aba (padrão: mês corrente): nome, vencimento, número/total, valor, indicação de estimado e status pago/pendente.
- **RF-17**: O card da despesa fixa permite marcar/desmarcar a parcela do mês como paga.
- **RF-18**: Se a despesa não tem parcela no mês selecionado, ela não aparece na aba do membro.
- **RF-19**: Despesas fixas **não** aparecem na página pública do membro.
- **RF-20**: No cabeçalho da aba do membro, o total soma os cartões **e** as parcelas de despesa fixa do mês (rótulo "Total do mês" quando houver despesa fixa), e a barra de distribuição mostra cada despesa fixa como uma fatia própria, com contagem de despesas fixas ao lado de cartões/compras.

### Critério de aceite (caso real)
Cadastrar "Financiamento", dia 7, primeira parcela 07/01/2026, 37 parcelas, R$ 2.070,00; confirmar os valores de fev–nov/26 (2.070,00; 1.902,32; 1.924,88; 1.946,22; 1.968,02; 1.989,11; 2.013,00; 2.034,76; 2.058,00; 2.080,84); marcar vencidas como pagas. Resultado esperado em 01/12/2026: 11/37 pagas, última parcela em 07/01/2029, parcela 12 (07/12/2026) estimada em R$ 2.080,84 e visível na aba do membro.

## Experiência do Usuário

- Acesso à tela de despesas fixas pelo menu lateral, junto das demais seções.
- Formulário de cadastro curto, com prévia de data da última parcela (ex.: "Última parcela: 07/01/2029").
- Cronograma em lista/tabela com distinção visual clara entre confirmado e estimado (badge "Estimado") e entre pago e pendente — não só por cor.
- Edição de valor inline, em BRL.
- No card da aba do membro, visual consistente com os cards de cartão, diferenciado como "Despesa fixa".
- Estados de carregamento, erro e vazio tratados em todas as telas.
- Acessibilidade: navegação por teclado, labels nos campos, foco visível, contraste WCAG AA, valores respeitando o modo "ocultar valores" já existente.

## Restrições Técnicas de Alto Nível

- Deve se integrar à stack existente (api Fastify + Drizzle, web React) e ao modelo de membros já existente.
- Valores monetários em centavos, como no restante do sistema.
- Dados restritos ao usuário dono: nenhuma despesa fixa visível a outros usuários nem em links públicos.
- Mudança de schema aplicada com `drizzle-kit push` (banco já tem dados).
- Nenhum impacto em faturas, limite de cartão, coberturas ou pagamentos de membros.

## Fora de Escopo

- Dashboard/métricas globais somando cartões + despesas fixas (o total da aba do membro está no escopo — RF-20).
- Consulta pelo chat de IA.
- Rateio de uma despesa entre vários membros.
- Integração automática com Selic ou projeção por taxa percentual.
- Notificações/lembretes de vencimento.
- Alterar quantidade de parcelas, dia de vencimento ou data de início após o cadastro.
- Exibição na página pública do membro.
