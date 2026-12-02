# PRD — Desfazer Antecipação de Parcelas

## Visão Geral

Hoje, ao antecipar parcelas de uma compra, as parcelas futuras são movidas para a fatura atual e a operação não tem volta pela interface. Se o usuário antecipou por engano, escolheu a quantidade errada, ou queria apenas "ver como ficaria" a fatura, a única saída é editar/recriar a compra manualmente — trabalhoso e propenso a erro.

Esta funcionalidade torna a antecipação **reversível**: o usuário pode desfazer todas as antecipações de uma compra, devolvendo cada parcela à fatura de onde saiu, enquanto a fatura que recebeu as parcelas ainda estiver aberta. Isso também cobre, de forma simples, a necessidade de "simular" uma antecipação: antecipar, observar o impacto nas faturas e desfazer se não for vantajoso.

Público: usuário dono do cartão que gerencia compras parceladas (próprias ou atribuídas a membros) no card-track.

## Objetivos

- Permitir corrigir uma antecipação indesejada em **1 ação + 1 confirmação**, sem editar ou recriar a compra.
- Após desfazer, o estado da compra e das faturas fica **idêntico ao anterior à antecipação** (cada parcela na fatura original, valores das faturas restaurados, compra sem indicação de "antecipada").
- Zero casos de reversão que deixem fatura fechada ou parcela paga inconsistente (bloqueio garantido pelas regras RF-5 e RF-6).
- Sucesso percebido: usuário consegue usar antecipar + desfazer como forma de experimentar o impacto na fatura.

## Histórias de Usuário

- Como usuário, quero **desfazer a antecipação** de uma compra para corrigir quando antecipei por engano ou na quantidade errada.
- Como usuário, quero **antecipar para ver o impacto** nas faturas e desfazer se não compensar, para decidir com segurança.
- Como usuário, quero **saber por que não posso desfazer** (fatura já fechou ou parcela paga), para entender o estado do meu cartão.

Fluxo principal:
1. Usuário abre o menu de ações de uma compra que possui parcelas antecipadas.
2. Escolhe "Desfazer antecipação".
3. Vê confirmação com quantidade de parcelas e valor que sairá da fatura atual.
4. Confirma → parcelas voltam às faturas originais; lista e totais das faturas atualizam.

Casos extremos:
- Compra antecipada várias vezes (em mais de um momento/fatura) → todas as antecipações ainda reversíveis são desfeitas juntas.
- Fatura que recebeu as parcelas já fechou → ação indisponível, com motivo.
- Alguma parcela antecipada já paga → ação indisponível, com motivo.
- Compra sem parcelas antecipadas → ação não aparece.

## Funcionalidades Principais

### 1. Desfazer antecipação da compra

O que faz: devolve todas as parcelas antecipadas de uma compra (cota de um membro) às suas faturas originais.
Por que importa: elimina operação irreversível e habilita experimentar antecipações sem risco.

Requisitos funcionais:

- **RF-1**: A ação "Desfazer antecipação" deve estar disponível no menu de ações da compra somente quando a compra possuir ao menos uma parcela antecipada.
- **RF-2**: Ao desfazer, todas as parcelas antecipadas da compra devem voltar para a fatura em que estavam antes da antecipação.
- **RF-3**: Após desfazer, a compra deixa de ser marcada como antecipada e as parcelas deixam de ser marcadas como antecipadas, voltando a ser elegíveis para nova antecipação.
- **RF-4**: Os totais das faturas afetadas (fatura atual e faturas originais) devem refletir a reversão imediatamente após a ação.
- **RF-5**: A reversão deve ser bloqueada quando a fatura que recebeu as parcelas antecipadas já estiver fechada (fora do período aberto conforme dia de vencimento/fechamento do cartão).
- **RF-6**: A reversão deve ser bloqueada quando qualquer parcela antecipada da compra já estiver paga.
- **RF-7**: Quando bloqueada (RF-5/RF-6), o usuário deve ver o motivo do bloqueio em linguagem clara (ex.: "A fatura que recebeu as parcelas já fechou").
- **RF-8**: A operação é atômica: ou todas as parcelas da compra voltam, ou nenhuma (sem estado parcial em caso de erro).
- **RF-9**: A regra deve ser validada no servidor, não apenas na interface — requisição de reversão inválida retorna erro com mensagem do motivo.
- **RF-10**: Apenas o dono do cartão/compra pode desfazer a antecipação (mesmas regras de autorização da antecipação).

### 2. Confirmação antes de desfazer

- **RF-11**: Antes de executar, exibir diálogo de confirmação informando quantidade de parcelas a devolver e valor total que sairá da fatura atual.
- **RF-12**: Após sucesso, exibir feedback (toast) com o resultado; em erro, exibir a mensagem retornada.

## Experiência do Usuário

- Ação no mesmo menu de ações onde já existe "Antecipar parcelas", agrupada próxima a ela, com ícone e rótulo claros ("Desfazer antecipação").
- Diálogo de confirmação no padrão já usado no app (shadcn/Base UI), botão primário "Desfazer" e "Cancelar"; estado de carregamento durante a operação (botão desabilitado).
- Quando bloqueada, a ação pode aparecer desabilitada com o motivo visível (tooltip/descrição) ou o motivo é mostrado ao tentar — decisão de UI na Tech Spec, desde que o motivo fique acessível.
- Acessibilidade: diálogo com foco gerenciado e retorno de foco ao fechar, navegável por teclado, rótulos legíveis por leitor de tela, motivo de bloqueio não transmitido só por cor (WCAG 2.2 AA).
- Indicação visual de "antecipada" na compra deve sumir após a reversão.

## Restrições Técnicas de Alto Nível

- Deve se integrar ao modelo atual de antecipação (parcelas já registram a fatura original e o momento da antecipação) e ser compatível com os modos de antecipação do cartão (`gap`, `tail`) e com a reconciliação de antecipações existente.
- Compras compartilhadas entre membros não podem ser antecipadas hoje; a reversão segue o mesmo escopo (cota individual).
- Mudanças de schema, se houver, via `drizzle-kit push` (banco com dados).
- Dados financeiros pessoais: nenhuma exposição nova; endpoints autenticados e restritos ao dono.

## Fora de Escopo

- **Simulação sem efetivar** (prévia de impacto por fatura e lista de compras antecipáveis) — registrada como evolução futura; pode virar PRD próprio.
- Desfazer parcial (por evento de antecipação/fatura ou por parcela individual).
- Desfazer quando a fatura destino já fechou ou há parcela paga (sem override manual).
- Histórico/auditoria de antecipações e reversões.
- Desfazer em lote (várias compras de uma vez).
