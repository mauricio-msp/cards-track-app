import { describe, expect, it } from 'vitest'

import {
  buildInvoicePaymentSchema,
  centsToBRLMask,
  toInvoicePaymentPayload,
} from './invoice-payment-form'

const today = new Date(2026, 11, 2, 15)

describe('buildInvoicePaymentSchema', () => {
  // R$ 3.000,00 still open on the invoice
  const schema = buildInvoicePaymentSchema(300000, today)

  it('accepts a value up to the remaining total, dated today or earlier', () => {
    expect(schema.safeParse({ amount: '1.200,00', paidAt: today }).success).toBe(true)
    expect(schema.safeParse({ amount: '3.000,00', paidAt: new Date(2026, 10, 30) }).success).toBe(
      true,
    )
  })

  it.each(['', '0,00'])('rejects an empty or zero value (%s)', amount => {
    const result = schema.safeParse({ amount, paidAt: today })
    expect(result.success).toBe(false)
  })

  it('rejects a value above what is left to pay, telling how much is available', () => {
    const result = schema.safeParse({ amount: '3.000,01', paidAt: today })
    expect(result.success).toBe(false)
    // Intl separates the currency symbol with a non-breaking space
    expect(result.error?.issues[0].message).toMatch(
      /^Valor acima do restante da fatura \(R\$\s3\.000,00\)$/,
    )
  })

  it('rejects a future payment date', () => {
    const result = schema.safeParse({ amount: '10,00', paidAt: new Date(2026, 11, 3) })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0].message).toBe('A data não pode ser futura')
  })
})

describe('toInvoicePaymentPayload', () => {
  it('sends cents and a local calendar date', () => {
    expect(
      toInvoicePaymentPayload({ amount: '1.200,00', paidAt: new Date(2026, 11, 2, 23, 30) }),
    ).toEqual({ amount: 120000, paidAt: '2026-12-02' })
  })
})

describe('centsToBRLMask', () => {
  it('formats cents in the input mask', () => {
    expect(centsToBRLMask(120000)).toBe('1.200,00')
  })
})
