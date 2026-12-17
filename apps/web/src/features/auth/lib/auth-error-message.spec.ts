import { describe, expect, it } from 'vitest'

import { AUTH_FALLBACK_MESSAGE, authErrorMessage } from './auth-error-message'

describe('authErrorMessage', () => {
  it('translates a known better-auth code', () => {
    expect(authErrorMessage({ code: 'INVALID_EMAIL_OR_PASSWORD', status: 401 })).toBe(
      'E-mail ou senha inválidos.',
    )
  })

  it('reports rate limiting by status, whatever the code', () => {
    expect(authErrorMessage({ status: 429 })).toMatch(/Muitas tentativas/)
  })

  it('falls back to a pt-BR message for unknown codes and missing errors', () => {
    expect(authErrorMessage({ code: 'SOMETHING_NEW', status: 400 })).toBe(AUTH_FALLBACK_MESSAGE)
    expect(authErrorMessage(undefined)).toBe(AUTH_FALLBACK_MESSAGE)
  })
})
