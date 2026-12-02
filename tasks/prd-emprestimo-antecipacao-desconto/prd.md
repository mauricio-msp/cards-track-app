# PRD — Empréstimo no Cartão com Antecipação com Desconto

## Visão Geral

Alguns cartões (ex.: Nubank) oferecem empréstimo pessoal cobrado diretamente na fatura: um número fixo de prestações iguais que entram mês a mês, sem que exista uma "compra" real. Hoje o card-track só modela compras parceladas e assinaturas recorrentes sem fim, então o usuário não tem como registrar um empréstimo de forma clara, e a dívida não aparece corretamente no total devido pelo dono do cartão.

Além disso, empréstimos (e também compras parceladas) costumam permitir **antecipar prestações com desconto**: o banco cobra menos do que a soma das parcelas antecipadas. A antecipação atual do card-track só move parcelas para a fatura atual pelo valor cheio, sem registrar quanto foi efetivamente pago.

Esta funcionalidade permite:
1. Registrar um **empréstimo** no cartão como um lançamento parcelado identificado como empréstimo, atribuído ao membro dono, somando às dívidas dele.
2. Na **antecipação**, informar opcionalmente o **valor total pago**, registrando a diferença como desconto.

Caso motivador: empréstimo pessoal no cartão Nubank, **10 prestações de R$ 572,43**, 1ª prestação em **21/12/2026** e demais todo dia 21, atribuído ao membro que representa o dono da conta.

Público: usuário do card-track que gerencia cartões e as dívidas de membros.

## Objetivos

- Registrar um empréstimo no cartão em **um único cadastro**, com as N prestações distribuídas automaticamente nas faturas corretas.
- O valor das prestações do empréstimo **entra no total devido pelo membro atribuído**, da mesma forma que compras.
- Empréstimos são **identificáveis visualmente** e distinguíveis de compras na lista.
- Antecipar parcelas com desconto em **1 diálogo**, com a fatura atual refletindo exatamente o valor pago informado.
- Zero divergência entre o total da fatura e o valor efetivamente cobrado pelo banco após uma antecipação com desconto.

## Histórias de Usuário

- Como usuário, quero **cadastrar um empréstimo do cartão** com número de prestações, valor da prestação e data da 1ª prestação, para que ele apareça nas faturas futuras.
- Como usuário, quero que o empréstimo **some às dívidas do membro dono**, para ver o total real que ele deve.
- Como usuário, quero **distinguir empréstimos de compras** na lista, para entender a composição da fatura.
- Como usuário, quero **antecipar prestações informando o valor que paguei**, quando o banco dá desconto, para que a fatura bata com a cobrança real.
- Como usuário, quero **ver quanto economizei** em uma antecipação com desconto.
- Como usuário, quero **desfazer uma antecipação com desconto** e ver as parcelas voltarem ao valor original.

Fluxo principal — cadastro:
1. Usuário abre o cadastro de lançamento no cartão Nubank e marca o tipo "Empréstimo".
2. Informa descrição, valor da prestação (R$ 572,43), quantidade (10), data da 1ª prestação (21/12/2026) e o membro (dono).
3. Salva → 10 prestações são distribuídas nas faturas conforme a data de cada uma e o fechamento do cartão.

Fluxo principal — antecipação com desconto:
1. Usuário abre "Antecipar" no empréstimo (ou compra).
2. Escolhe quantas parcelas antecipar; o sistema mostra a soma cheia.
3. Opcionalmente informa o valor total pago (menor que a soma).
4. Confirma → as parcelas vão para a fatura atual com o valor pago; o desconto aparece registrado.

Casos extremos:
- Valor pago em branco → antecipação pelo valor cheio (comportamento atual).
- Valor pago maior que a soma cheia ou ≤ 0 → bloqueado com mensagem.
- Antecipação com desconto desfeita → parcelas voltam às faturas originais com o valor original.
- Data da 1ª prestação após o fechamento da fatura do mês → 1ª prestação cai na fatura seguinte, seguindo a regra de competência do cartão.

## Funcionalidades Principais

### 1. Lançamento do tipo Empréstimo

O que faz: permite marcar um lançamento parcelado como empréstimo, com data da 1ª prestação e valor fixo da prestação.
Por que importa: representa corretamente uma dívida que não é compra e a soma às dívidas do membro.

Requisitos funcionais:

- **RF-1**: O cadastro de lançamento deve permitir escolher o tipo **Compra** (padrão) ou **Empréstimo**.
- **RF-2**: Para empréstimo, o usuário informa: descrição, valor da prestação, quantidade de prestações, data da 1ª prestação, cartão e membro responsável.
- **RF-3**: As prestações do empréstimo têm valor fixo igual ao informado (não é um valor total dividido), e o total do empréstimo é exibido como prestação × quantidade (ex.: 10 × R$ 572,43 = R$ 5.724,30).
- **RF-4**: A N-ésima prestação tem data igual à data da 1ª prestação + (N−1) meses, no mesmo dia, e conta **no mês da sua data de cobrança**, sem aplicar o fechamento do cartão (ex.: cobrança todo dia 21 a partir de 21/12/2026 → Dezembro/2026 … Setembro/2027). *(Ajustado em 2026-11-27 a pedido do usuário; antes seguia a competência do cartão.)*
- **RF-5**: As prestações do empréstimo somam ao total devido pelo membro atribuído e ao total das faturas, como as parcelas de compras.
- **RF-6**: Empréstimos são exibidos na lista com identificação visual de "Empréstimo" (ex.: badge/ícone) e podem ser filtrados ou buscados como as compras.
- **RF-7**: Empréstimos suportam as mesmas ações de compras: excluir, antecipar e desfazer antecipação, sujeitas às mesmas regras (ex.: cartão precisa suportar antecipação; lançamento não pode estar dividido entre membros para antecipar). *(Ajustado em 2026-11-27 após QA: "editar" saiu do escopo — ver Fora de Escopo.)*
- **RF-8**: Empréstimos não alteram o comportamento de compras e assinaturas existentes.

### 2. Antecipação com valor pago (desconto)

O que faz: na antecipação, permite informar o valor total efetivamente pago pelas parcelas antecipadas.
Por que importa: a fatura passa a refletir o valor real cobrado pelo banco.

Requisitos funcionais:

- **RF-9**: O diálogo de antecipação exibe a soma cheia das parcelas selecionadas e um campo opcional "Valor pago".
- **RF-10**: Se "Valor pago" não for informado, a antecipação usa o valor cheio (comportamento atual inalterado).
- **RF-11**: "Valor pago" deve ser > 0 e ≤ soma cheia das parcelas antecipadas; fora disso, a operação é bloqueada com mensagem clara. A validação ocorre no servidor.
- **RF-12**: Com valor pago informado, o total das parcelas antecipadas na fatura atual passa a ser exatamente o valor pago, distribuído entre as parcelas de modo que a soma bata ao centavo.
- **RF-13**: O desconto (soma cheia − valor pago) fica registrado e é exibido no lançamento antecipado (ex.: "Antecipado com desconto de R$ X").
- **RF-14**: O total devido pelo membro reflete o valor pago, não o valor cheio, após a antecipação.
- **RF-15**: Desfazer uma antecipação com desconto devolve cada parcela à fatura original **com seu valor original** e remove o desconto registrado, mantendo as regras de bloqueio existentes (fatura fechada, parcela paga).
- **RF-16**: O campo "Valor pago" vale para qualquer lançamento antecipável (compras e empréstimos).
- **RF-17**: Após sucesso, exibir feedback com o valor pago e o desconto obtido; em erro, exibir a mensagem retornada.

### 3. Cadastro do caso motivador

- **RF-18**: Após a entrega, o empréstimo Nubank (10 × R$ 572,43, 1ª prestação em 21/12/2026, membro dono) deve ser cadastrado pelo fluxo da RF-1/RF-2 e aparecer nas faturas de dezembro/2026 em diante, conforme a competência do cartão Nubank.

## Experiência do Usuário

- O tipo Empréstimo aparece no mesmo formulário de lançamento, sem criar uma tela nova. Ao escolher Empréstimo, os campos mudam para "valor da prestação" e "data da 1ª prestação".
- Na lista de lançamentos, o empréstimo mostra a prestação atual/total (ex.: 1/10) e um badge "Empréstimo".
- No diálogo de antecipação, a soma cheia aparece acima do campo "Valor pago", e o desconto calculado aparece em tempo real enquanto o usuário digita.
- Os valores monetários usam o formato BRL (R$ 1.234,56), com a mesma máscara de entrada dos demais campos de valor.
- Acessibilidade: campos com label visível; erro de validação associado ao campo (`aria-describedby`) e anunciado; o badge não depende só de cor (texto "Empréstimo"); navegação completa por teclado no diálogo.
- Estados de loading, erro e vazio são tratados como nas demais telas de compras.

## Restrições Técnicas de Alto Nível

- Deve reutilizar o modelo existente de lançamentos parcelados, faturas e membros, além das regras de competência de fatura e de antecipação/desfazer antecipação já existentes.
- Valores monetários em centavos, sem perda de precisão (soma das parcelas descontadas = valor pago, exato).
- O banco já tem dados: mudanças de schema não podem perder dados existentes. Compras existentes continuam como tipo Compra.
- Dados financeiros pessoais: mesmas regras de autorização atuais (só o dono do cartão vê e altera os seus lançamentos).
- Sem integração externa com o Nubank: o cadastro é manual.

## Fora de Escopo

- Integração automática com o banco/Nubank (importar empréstimo ou valores de antecipação).
- Cálculo automático de juros, CET ou desconto de antecipação (o usuário informa o valor pago).
- Simulação de quitação total com cálculo de desconto pelo sistema.
- Flag ou conceito novo de "titular" para membros (usa-se o membro existente que representa o dono).
- Empréstimos fora do cartão (conta corrente, consignado etc.).
- Prestações de valor variável dentro do mesmo empréstimo (fora da antecipação com desconto).
- Edição de empréstimo (e de compras em geral): o endpoint de edição de lançamentos não existe na API; será tratado como feature própria.
