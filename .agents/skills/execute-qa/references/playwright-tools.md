# Referência — Ferramentas Playwright MCP

| Ferramenta | Uso |
|------------|-----|
| `browser_navigate` | Navegar até as páginas da aplicação |
| `browser_snapshot` | Capturar o estado acessível da página (preferível ao screenshot para análise) |
| `browser_click` | Interagir com botões, links e elementos clicáveis |
| `browser_type` | Preencher campos de formulário |
| `browser_fill_form` | Preencher vários campos de uma vez |
| `browser_select_option` | Selecionar opções em dropdowns |
| `browser_press_key` | Simular teclas (Enter, Tab, Escape, etc.) |
| `browser_take_screenshot` | Capturar evidência visual |
| `browser_console_messages` | Checar o console do navegador por erros |
| `browser_network_requests` | Verificar chamadas de API |
| `browser_wait_for` | Aguardar texto/estado antes de prosseguir |

> No card-track as ferramentas são expostas com o prefixo `mcp__plugin_playwright_playwright__` (ex.: `mcp__plugin_playwright_playwright__browser_navigate`).
