# PRD — Projeção de Saldo Mensal pelo Salário

## Visão Geral

O card-track mostra quanto se deve em cada cartão e nas despesas fixas, mas não responde à pergunta que importa para o controle financeiro: **"quanto vai sobrar (ou faltar) do meu salário em cada mês?"**. Hoje o usuário precisa somar tudo de cabeça, e cada nova compra parcelada muda os meses seguintes sem que ele perceba.

Esta funcionalidade cadastra a renda do usuário (salário bruto, descontos fixos e rendas extras previstas — férias, 13º salário e saque-aniversário do FGTS) e projeta, mês a mês, a renda contra as despesas já conhecidas, mostrando a sobra ou falta de cada mês e o efeito das rendas extras sobre as dívidas. A projeção se atualiza automaticamente quando novas despesas entram.

Caso real: salário bruto R$ 7.713,26, INSS e IRRF de folha e um desconto fixo de R$ 12,00 (líquido R$ 5.849,84); despesas nos cartões e um financiamento de ~R$ 2.080/mês até jan/2029.

## Objetivos

- Mostrar, para os próximos 12 meses, a renda, as despesas e a sobra/falta de cada mês em uma única tela.
- Refletir qualquer nova compra, parcela ou despesa fixa na projeção sem ação manual do usuário.
- Permitir planejar o uso de férias, 13º e saque-aniversário comparando os meses **com** e **sem** essas rendas extras.
- Configurar o caso real (salário, desconto, extras) em menos de 3 minutos.

## Histórias de Usuário

- Como usuário, quero cadastrar meu salário bruto e meus descontos fixos, para que a projeção use o que de fato cai na conta.
- Como usuário, quero ver mês a mês quanto sobra ou falta depois das faturas e despesas fixas, para saber com antecedência quando vou apertar.
- Como usuário, quero lançar férias, 13º e saque-aniversário nos meses em que vou recebê-los, com valores sugeridos que eu possa ajustar.
- Como usuário, quero alternar entre "com extras" e "sem extras", para ver o quanto essas rendas cobrem os meses negativos.
- Como usuário, quero que uma compra parcelada nova apareça na projeção dos meses seguintes, para avaliar o impacto antes de comprar mais.

**Casos extremos**
- Mês com despesas maiores que a renda → falta destacada.
- Usuário sem renda cadastrada → a tela orienta o cadastro em vez de mostrar números enganosos.
- Parcelas estimadas (despesas fixas com valor futuro desconhecido) → o mês sinaliza que contém valores estimados.
- Mudança de salário no meio do período → vale a partir do mês informado.
- Mês sem nenhuma despesa → sobra = renda.

## Funcionalidades Principais

### 1. Cadastro de renda
- **RF-1**: O usuário cadastra o salário bruto mensal e uma lista de descontos fixos (nome + valor). A renda líquida mensal = bruto − INSS − IRRF − soma dos descontos. INSS (tabela progressiva 2026, até o teto) e IRRF (tabela mensal + redutor da Lei 15.270/2025, com dependentes) são calculados automaticamente; o usuário pode desligar o cálculo e informar o número de dependentes.
- **RF-2**: O salário tem uma data de vigência (mês/ano de início). Um novo valor de salário vale a partir do seu mês de vigência e não altera meses anteriores.
- **RF-3**: O usuário escolhe qual membro o representa ("meu membro"); por padrão, o membro titular. Só as despesas desse membro entram na projeção.

### 2. Rendas extras
- **RF-4**: O usuário lança rendas extras por mês, com tipo (Férias, 13º salário, Saque-aniversário FGTS, Outro), mês/ano e valor.
- **RF-5**: Ao escolher o tipo, o sistema sugere um valor editável:
  - 13º salário: **uma parcela por vez** (o valor da 2ª só é conhecido quando cai). 1ª parcela (padrão novembro): 50% do bruto; 2ª parcela (padrão dezembro): 50% do bruto − INSS − IRRF sobre o 13º integral (tributação exclusiva). Mês e valor editáveis.
  - Férias: ver RF-6a (cálculo pelo período).
  - Saque-aniversário FGTS: sem sugestão automática; o usuário informa valor e mês do aniversário.
- **RF-6**: O usuário pode editar e excluir rendas extras.
- **RF-6a (férias)**: Férias são lançadas por **período (início e fim, até 30 dias)**. O sistema calcula os dias, o mês de pagamento (2 dias antes do início, art. 145 CLT) e sugere o líquido do recibo (dias/30 × bruto × 4/3 − INSS − IRRF), editável. Em cada mês tocado pelas férias, o salário passa a ser só dos dias trabalhados (30 − dias de férias no mês), com o INSS do mês completando o total sobre salário + férias. No cenário "Sem extras" as férias são ignoradas por inteiro (salário cheio, sem recibo).
- **RF-6b (fluxo de caixa)**: Opção "meu salário paga as contas do mês seguinte": cada mês da projeção confronta as contas do mês com a renda (salário e extras) recebida no mês anterior; a tabela indica "renda de <mês>".

### 3. Projeção mensal
- **RF-7a (fluxo de caixa por data — substitui RF-6b e RF-10a)**: A projeção é um saldo em conta percorrido por datas. Ponto de partida: "saldo em conta hoje" informado pelo usuário (contas vencidas até essa data são consideradas pagas). Entradas datadas: salário no último dia útil (ou dia fixo configurável); férias 2 dias antes do início; 13º e extras no dia informado (padrão: 1ª parcela com o salário, 2ª no dia 20). Saídas datadas: fatura de cada cartão no seu dia de vencimento; despesa fixa no seu vencimento. Por mês: saldo inicial, entradas, saídas, sobra/falta, saldo final e **menor saldo do mês com a data** (alerta quando fica negativo antes da próxima entrada). O detalhe do mês mostra a linha do tempo com o saldo após cada evento.
- **RF-7**: Para cada um dos próximos 12 meses (a partir do mês corrente), o sistema calcula:
  - **Renda**: salário líquido vigente no mês;
  - **Extras**: soma das rendas extras do mês;
  - **Cartões**: soma das parcelas do "meu membro" com competência no mês, por cartão;
  - **Despesas fixas**: soma das parcelas de despesa fixa do "meu membro" com vencimento no mês;
  - **Resultado**: renda + extras − cartões − despesas fixas (sobra se positivo, falta se negativo).
- **RF-8**: A projeção usa sempre os dados atuais; nova compra, parcela, antecipação ou despesa fixa altera os meses afetados na próxima visualização.
- **RF-9**: Meses que contêm parcelas estimadas são sinalizados como "estimado".
- **RF-10**: O sistema exibe o **saldo acumulado**: soma dos resultados desde o primeiro mês exibido, mostrando se as sobras de um mês cobrem as faltas seguintes.
- **RF-10a (cofrinho)**: O usuário informa o saldo atual do cofrinho. Cada mês mostra a **sobra** (guardou no cofrinho) ou **falta** (tirou do cofrinho) e o saldo do cofrinho após o mês; saldo negativo indica que o cofrinho não cobre. Períodos futuros continuam o saldo a partir do mês atual; períodos passados partem de zero.
- **RF-11**: O usuário navega para períodos seguintes/anteriores de 12 meses.

### 4. Modo de cenário (com / sem extras)
- **RF-12**: Um seletor alterna o cenário entre **"Com extras"** e **"Sem extras"**. No modo "Sem extras", as rendas extras são ignoradas no resultado e no acumulado.
- **RF-13**: No modo "Com extras", cada mês com renda extra mostra quanto o resultado melhorou em relação ao cenário sem extras.

### 5. Visualização comparativa
- **RF-14**: Tabela mês a mês com colunas Renda, Extras, Cartões, Despesas fixas, Resultado e Acumulado; a linha do mês corrente fica destacada.
- **RF-15**: Gráfico de barras por mês comparando renda total (renda + extras) e despesas totais, com o resultado de cada mês visível (sobra/falta).
- **RF-16**: Resumo no topo: renda líquida mensal, total de extras no período, mês de maior falta e saldo acumulado ao final do período.
- **RF-17**: Ao selecionar um mês, o usuário vê o detalhamento: despesas por cartão, por despesa fixa e cada renda extra.

### Critério de aceite (caso real)
Salário bruto R$ 7.713,26 → INSS R$ 881,38, IRRF R$ 970,04, desconto fixo R$ 12,00 → renda líquida R$ 5.849,84 em todos os meses. Em dez/2026, a despesa fixa "Financiamento" (R$ 2.080,84, estimado) e a parte do Maurício nos cartões aparecem como despesas; o mês é marcado como estimado. Lançando 13º em nov e dez/2027 (sugestões R$ 3.856,63 em nov e R$ 2.005,21 em dez), o modo "Com extras" mostra cada mês melhorado exatamente pelo valor lançado.

## Experiência do Usuário

- Nova seção "Projeção" no menu lateral.
- Tela com: resumo no topo, seletor de cenário (Com extras / Sem extras), gráfico e tabela; navegação de período (‹ ›).
- Configuração de renda (salário, descontos, meu membro) e rendas extras acessível pela própria tela (ex.: botão "Configurar renda" e "Adicionar renda extra"); sem renda cadastrada, a tela mostra estado vazio com chamada para configurar.
- Sobra e falta diferenciadas por cor **e** por sinal/texto ("Sobra"/"Falta"); valores estimados com indicação textual.
- Valores respeitam o modo "ocultar valores" existente.
- Estados de carregamento, erro e vazio tratados; tabela legível em mobile (rolagem horizontal ou layout em cards).
- Acessibilidade: gráfico com alternativa textual (a tabela), navegação por teclado, foco visível, contraste WCAG AA.

## Restrições Técnicas de Alto Nível

- Reaproveitar os dados já existentes de compras/parcelas por membro, competência de fatura por cartão e despesas fixas — sem duplicar dados de despesas.
- Valores monetários em centavos.
- Dados de renda são sensíveis: restritos ao usuário dono, nunca expostos em link público de membro.
- Mudança de schema com `drizzle-kit push`.
- Sem integrações externas (sem consulta a INSS, Receita, FGTS ou bancos).

## Fora de Escopo

- Outras retenções legais além de INSS/IRRF (pensão alimentícia, contribuição sindical) — usar "descontos fixos".
- Declaração anual de IR (restituição/ajuste).
- Contabilizar compras de outros membros, reembolsos e pagamentos de membros.
- Saldo real de conta bancária, investimentos ou conciliação bancária.
- Integração com o app do FGTS para obter o valor do saque-aniversário.
- Alertas/notificações de falta prevista.
- Várias fontes de renda recorrentes (ex.: segundo emprego, aluguel recebido) — apenas um salário mais extras pontuais.
- Projeção de despesas que ainda não existem (ex.: média de gastos variáveis).
