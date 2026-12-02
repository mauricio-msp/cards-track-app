---
name: create-prd
description: Cria Documentos de Requisitos de Produto (PRD) a partir de pedidos de funcionalidade nova, seguindo um fluxo de clarificação → plano → rascunho. Gera um PRD padronizado em tasks/prd-[slug]/prd.md. Use sempre que o usuário quiser criar um PRD, definir requisitos, descrever ou planejar uma feature nova, ou fixar o "o quê" e o "porquê" de algo a construir — mesmo que não diga a sigla "PRD". Não use para: especificação técnica ou arquitetura (create-techspec), quebra em tarefas (create-tasks), implementação de código, correção de bugs, nem documentação de código que já existe.
---

# Criação de PRD

Um PRD descreve **o quê** e **o porquê** de uma funcionalidade — nunca **como** implementar (isso é da Tech Spec). O objetivo é remover ambiguidade antes de qualquer decisão técnica. Um PRD bom deixa claro o problema, para quem, e como se mede sucesso.

Esta skill produz um artefato em disco (`prd.md`) que serve de entrada para a `create-techspec`. O caminho do arquivo é o contrato entre as etapas do pipeline — por isso a estrutura de pastas importa.

## Procedimento

### Passo 1 — Validar pré-requisitos
1. Confirme que o usuário deu um nome ou descrição da funcionalidade. Sem isso, não há o que documentar — peça antes de continuar.
2. Derive o slug em kebab-case. Esse slug é a **chave do contrato** — `create-techspec` e `create-tasks` reencontram a pasta por ele, então precisa ser determinístico. Algoritmo fixo:
   - minúsculas; remover acentos (`antecipação` → `antecipacao`);
   - remover stopwords PT (`o`, `a`, `de`, `do`, `da`, `em`, `um`, `uma`, `para`, `com`, `e`);
   - manter no máximo 4 palavras significativas, unidas por `-`.
   - Ex: "Exportar o extrato de compras de um cartão em CSV" → `exportar-extrato-compras-cartao`.
   - Confirme o slug com o usuário no Passo 3, junto do plano — ele é difícil de mudar depois.
3. A pasta de saída é `tasks/prd-[slug]/` **na raiz do monorepo** (onde está `pnpm-workspace.yaml` / `CLAUDE.md`), não no cwd atual. Ancore sempre na raiz do repositório.

### Passo 2 — Clarificar requisitos (obrigatório)
Perguntar antes de escrever evita gerar um PRD baseado em suposições erradas. É mais barato perguntar agora do que reescrever depois.

1. Use a ferramenta `AskUserQuestion` para clarificar **antes** de gerar qualquer conteúdo. Ela cabe até 4 perguntas por chamada — agrupe as áreas abaixo em 1–2 chamadas (não faça uma chamada por área, cansa o usuário).
2. Cubra as áreas do checklist de clarificação:
   - **Problema e objetivos**: que problema resolve, metas mensuráveis.
   - **Usuários e histórias**: quem usa, histórias de usuário, fluxos principais.
   - **Funcionalidade central**: entradas/saídas de dados, ações possíveis.
   - **Escopo e planejamento**: o que fica de fora, dependências.
   - **Design e experiência**: diretrizes de UI/UX e acessibilidade.
   - **Restrições e dados sensíveis**: integrações externas, compliance/regulatório, sensibilidade e privacidade de dados. Alimenta a seção "Restrições Técnicas de Alto Nível" do template — sem esta área, aquela seção vira suposição.
3. Não avance para o Passo 3 enquanto não tiver as respostas. Suposição não vira requisito.
4. **Sem canal interativo** (execução automatizada/subagente): se as respostas já vierem no prompt, use-as e siga; se não vierem, pare e reporte que faltam — não invente requisitos.

### Passo 3 — Planejar o PRD (obrigatório)
Alinhar a abordagem antes de escrever evita retrabalho de estrutura.

1. Monte um plano curto:
   - Abordagem seção por seção.
   - Pontos que precisam de pesquisa (use Web Search para regras de negócio quando necessário).
   - Suposições e dependências.
2. Apresente o plano ao usuário para alinhamento. Espere confirmação.

### Passo 4 — Rascunhar o PRD (obrigatório)
1. Leia o template em `assets/prd-template.md` e siga a estrutura dele.
2. Foque em O QUÊ e PORQUÊ. Detalhe de implementação pertence à Tech Spec — se estiver escrevendo "como fazer", parou no lugar errado.
3. Numere os requisitos funcionais (facilita a Tech Spec e as tasks referenciarem).
4. Mantenha abaixo de ~2.000 palavras. PRD longo esconde o essencial.
5. Não desvie da estrutura do template.
6. Texto do PRD em PT-BR. Identificadores de código (se citados) em inglês, seguindo o padrão do card-track.

### Passo 5 — Salvar o PRD (obrigatório)
1. Crie a pasta `tasks/prd-[slug]/` na raiz do monorepo (ver Passo 1.3).
2. Salve em `tasks/prd-[slug]/prd.md`.

### Passo 6 — Reportar resultado
1. Informe o caminho final do arquivo.
2. Dê um resumo curto do que o PRD define.
3. Indique o próximo passo: rodar `create-techspec` para o mesmo slug.

## Princípios
- Clarificar antes de planejar; planejar antes de rascunhar.
- Preferir afirmações mensuráveis a adjetivos vagos.
- PRD define resultados e restrições, não implementação.
- Sempre considerar usabilidade e acessibilidade.

## Checklist de qualidade
- [ ] Perguntas de clarificação feitas e respondidas.
- [ ] Plano apresentado e alinhado.
- [ ] PRD gerado a partir do template.
- [ ] Requisitos funcionais numerados.
- [ ] Arquivo salvo em `./tasks/prd-[slug]/prd.md`.
- [ ] Caminho final informado e próximo passo indicado.

## Tratamento de erros
- Contexto insuficiente do usuário → faça mais perguntas de clarificação antes de prosseguir.
- Template ausente em `assets/prd-template.md` → reporte e pare. Não invente estrutura de PRD.
- Pasta de saída já existe → confirme com o usuário antes de sobrescrever.
