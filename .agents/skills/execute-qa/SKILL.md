---
name: execute-qa
description: Valida a implementação de uma feature contra PRD, Techspec e Tasks via testes E2E com o Playwright MCP, verificação de acessibilidade (WCAG 2.2) e análise visual. Documenta todos os bugs encontrados com evidência em screenshot em `bugs.md` e gera um relatório de QA. Use quando o usuário pedir para rodar QA, validar uma feature no navegador, ou testar a completude da implementação. Não use para code review de diff (execute-review), correção de bugs (execute-bugfix), nem implementação de task (execute-task).
---

# QA (Quality Assurance)

Valida a feature ponta a ponta no navegador via **Playwright MCP**, confere acessibilidade e aparência, e registra bugs com evidência. O QA não aprova nada por leitura de código — só por comportamento observado.

## Procedimento

### Passo 1 — Análise da documentação (obrigatório)
1. Leia `tasks/prd-[slug]/prd.md` e extraia TODOS os requisitos funcionais numerados.
2. Leia `tasks/prd-[slug]/techspec.md` e confira as decisões técnicas implementadas.
3. Leia `tasks/prd-[slug]/tasks.md` e verifique o status de conclusão de cada task.
4. Monte um checklist de verificação a partir dos requisitos.
5. Não pule — entender os requisitos é fundamental para o QA.

### Passo 2 — Preparar o ambiente (obrigatório)
1. Confirme que a aplicação está rodando em localhost (`pnpm dev` na raiz, ou `pnpm dev:web` / `pnpm dev:api`).
2. Use `browser_navigate` (Playwright MCP) para acessar a aplicação.
3. Confirme que a página carregou com `browser_snapshot`.

### Passo 3 — Testes E2E com Playwright MCP (obrigatório)
1. Leia `references/playwright-tools.md` para a referência das ferramentas disponíveis.
2. Para cada requisito funcional do PRD:
   a. Navegue até a feature.
   b. Execute o fluxo esperado.
   c. Verifique o resultado.
   d. Capture screenshot de evidência.
   e. Marque como PASSOU ou FALHOU.
3. Use `browser_snapshot` **antes** de interagir, para entender o estado atual da página.
4. Cheque o console por erros JS com `browser_console_messages`.
5. Verifique as chamadas de API com `browser_network_requests`.

### Passo 4 — Acessibilidade (obrigatório)
Para cada tela/componente, verifique:
- Navegação por teclado funciona (Tab, Enter, Escape) — teste com `browser_press_key`.
- Elementos interativos têm labels descritivos.
- Imagens têm `alt` apropriado.
- Contraste de cor adequado.
- Formulários com labels associados aos inputs.
- Mensagens de erro claras e acessíveis.
- Use `browser_snapshot` para conferir labels e estrutura semântica.
- Siga o padrão **WCAG 2.2**.

### Passo 5 — Verificação visual (obrigatório)
1. Capture screenshots das telas principais com `browser_take_screenshot`.
2. Verifique layouts em diferentes estados (vazio, com dados, erro).
3. Documente inconsistências visuais.
4. Verifique responsividade quando aplicável.

### Passo 6 — Documentação de bugs
1. Para cada bug: ID, Descrição, Severidade (Alta/Média/Baixa), Screenshot.
2. Salve em `tasks/prd-[slug]/bugs.md` (formato que a skill `execute-bugfix` consome).
3. Se achar um bug bloqueante, documente e reporte imediatamente.

### Passo 7 — Gerar relatório de QA (obrigatório)
1. Leia o template em `assets/qa-report-template.md`.
2. Preencha todas as seções com os resultados reais.
3. Status **APROVADO** só quando TODOS os requisitos do PRD forem verificados e estiverem funcionando.

## Tratamento de erros
- Aplicação não está rodando → oriente iniciar com `pnpm dev` antes de tentar de novo.
- Playwright MCP indisponível → reporte e sugira validação manual no navegador (o projeto ainda não tem runner E2E próprio).
- Bug bloqueante impede testar o resto → documente e continue pelas áreas testáveis.
