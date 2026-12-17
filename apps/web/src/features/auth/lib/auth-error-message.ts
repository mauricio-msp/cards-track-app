/**
 * better-auth returns its error messages in English. The UI shows them in pt-BR,
 * keyed by the stable `code` the client receives alongside the message.
 */
const AUTH_ERROR_MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'E-mail ou senha inválidos.',
  INVALID_EMAIL: 'E-mail inválido.',
  INVALID_PASSWORD: 'Senha inválida.',
  PASSWORD_TOO_SHORT: 'A senha é muito curta.',
  PASSWORD_TOO_LONG: 'A senha é muito longa.',
  PASSWORD_COMPROMISED: 'Essa senha apareceu em vazamentos de dados. Escolha outra senha.',
  USER_NOT_FOUND: 'Usuário não encontrado.',
  USER_ALREADY_EXISTS: 'Já existe uma conta com este e-mail.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Já existe uma conta com este e-mail. Use outro e-mail.',
  EMAIL_NOT_VERIFIED: 'Confirme seu e-mail antes de entrar.',
  INVALID_TOKEN: 'Link inválido ou expirado. Solicite um novo.',
  CREDENTIAL_ACCOUNT_NOT_FOUND: 'Esta conta não tem senha cadastrada. Entre com o Google.',
  FAILED_TO_CREATE_USER: 'Não foi possível criar a conta. Tente novamente.',
  FAILED_TO_CREATE_SESSION: 'Não foi possível iniciar a sessão. Tente novamente.',
  COULD_NOT_CREATE_SESSION: 'Não foi possível iniciar a sessão. Tente novamente.',
  SESSION_EXPIRED: 'Sua sessão expirou. Entre novamente.',
}

const TOO_MANY_REQUESTS = 'Muitas tentativas. Aguarde um instante e tente novamente.'

export const AUTH_FALLBACK_MESSAGE = 'Não foi possível concluir a operação. Tente novamente.'

export function authErrorMessage(error: { code?: string; status?: number } | null | undefined) {
  if (error?.status === 429) return TOO_MANY_REQUESTS
  return (error?.code && AUTH_ERROR_MESSAGES[error.code]) || AUTH_FALLBACK_MESSAGE
}
