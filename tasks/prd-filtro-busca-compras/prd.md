# PRD — Filtro/Busca de Compras

## Visão Geral

Hoje a lista de compras de um cartão só pode ser filtrada por mês e ano (via `usePurchasesFilter`). Quando um mês tem muitas compras, encontrar um lançamento específico ("aquela compra do mercado", "o que a Ana comprou") exige rolar a lista inteira.

Esta funcionalidade adiciona um **campo de busca textual** à área de filtros de compras: o usuário digita um termo e a lista mostra apenas as compras cuja descrição, categoria ou nome de membro associado casem com o texto. É uma melhoria de usabilidade, client-side, sem mudança de dados no backend.

> **Nota:** esta feature também serve de caso de teste ponta a ponta do pipeline de skills (PRD → … → entrega).

## Objetivos

- Reduzir o tempo para localizar uma compra específica numa lista longa.
- Filtro **reativo**: resultado atualiza enquanto o usuário digita (com debounce), sem botão "buscar".
- Zero regressão no filtro de mês/ano existente — a busca **compõe** com ele.
- Métrica de sucesso: em uma lista com N compras, localizar um item por termo conhecido em ≤1 interação (digitar), sem rolagem manual.

## Histórias de Usuário

- Como **usuário do cartão**, quero digitar parte da descrição de uma compra para ver só as compras que casam, para não rolar a lista toda.
- Como **usuário**, quero que a busca considere também a **categoria** e o **nome do membro**, para achar "todas as compras da Ana" ou "tudo de mercado".
- Como **usuário**, quero que a busca respeite o mês/ano já selecionados, para refinar dentro do período que estou olhando.
- Como **usuário**, quero limpar a busca junto com os demais filtros em um só lugar.
- Caso extremo: termo sem resultado → a lista mostra um estado vazio claro, não uma tela em branco.

## Funcionalidades Principais

### Campo de busca de compras
Campo de texto na área de filtros da lista de compras. Filtra a lista exibida, client-side, conforme o usuário digita.

- **RF-01** — Exibir um campo de busca (input de texto) na área de filtros de compras, com placeholder claro (ex.: "Buscar compras…").
- **RF-02** — O match é por **substring, case-insensitive e insensível a acento**, aplicado a: `description`, `category` (quando presente) e ao **nome de cada membro** associado à compra. Uma compra casa se qualquer um desses campos contiver o termo.
- **RF-03** — A busca **compõe em AND** com o filtro de mês/ano existente: o resultado é a interseção (ex.: mês = Julho E texto = "uber").
- **RF-04** — A busca é reativa com **debounce** (~300 ms) para não filtrar a cada tecla.
- **RF-05** — Limpar a busca está integrado ao "limpar filtros" existente; o contador de filtros ativos (`activeCount`) passa a considerar a busca quando ela tem texto.
- **RF-06** — Quando nenhum item casa, exibir um **estado vazio** com mensagem ("Nenhuma compra encontrada"), preservando os controles de filtro.

## Experiência do Usuário

- O campo de busca fica visível e acessível junto dos filtros atuais de compras (não escondido atrás de outra ação).
- Feedback imediato: a lista reage enquanto digita; o estado vazio comunica claramente que o termo não retornou resultados.
- Acessibilidade: input com `label` associado (ou `aria-label`), navegável por teclado, com botão/ação de limpar acessível. Segue os tokens e componentes shadcn já usados no projeto.
- Sem mudança de layout disruptiva — a busca soma à área de filtros existente.

## Restrições Técnicas de Alto Nível

- **Web-only, client-side**: nenhuma alteração de schema, endpoint ou contrato de API. A busca opera sobre os dados de compras já carregados no cliente.
- Depende de o payload de compras já expor descrição, categoria e nomes dos membros associados (a validar na Tech Spec).
- Sem persistência do termo de busca (não é salvo entre sessões).
- Privacidade: nenhum dado novo é coletado ou enviado; a busca é puramente local.

## Fora de Escopo

- Busca server-side / paginada.
- Filtrar por valor, data específica, parcela, status de antecipação ou outros campos além dos citados.
- Histórico de buscas, sugestões/autocomplete ou destaque (highlight) do termo nos resultados.
- Qualquer mudança no filtro de mês/ano além de compor com a busca.
