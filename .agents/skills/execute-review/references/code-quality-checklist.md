# Code Quality Checklist

| Aspecto | Verificação |
|---------|-------------|
| Complexidade | Funções curtas, baixa complexidade ciclomática |
| DRY | Sem código duplicado |
| SOLID | Princípios SOLID respeitados |
| Nomeação | Nomes claros e descritivos; kebab-case em arquivos web |
| Comentários | Comentários só onde necessário |
| Tratamento de erro | Erros tratados; loading/error/empty no web |
| Composição | Composição > proliferação de props booleanas |
| Data fetching | Web usa TanStack Query (sem `fetch` direto no componente) |
| Tipagem | Sem `any`; props tipadas direto na função (sem `React.FC`) |
| shadcn | Componentes base via shadcn (não reconstruídos à mão) |
| Segurança | Sem vulnerabilidade óbvia (SQL injection, XSS, secrets no código) |
| Performance | Sem problema óbvio de performance |
