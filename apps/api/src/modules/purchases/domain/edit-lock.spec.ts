import { describe, expect, it } from 'vitest'

import { computeEditLock, type InstallmentLockInput } from './edit-lock'

const inst = (overrides: Partial<InstallmentLockInput> = {}): InstallmentLockInput => ({
  paidAt: null,
  anticipated: false,
  invoiceStatus: 'open',
  ...overrides,
})

describe('computeEditLock', () => {
  it('is unlocked when every installment is in an open invoice', () => {
    expect(computeEditLock([inst(), inst()])).toEqual({ financialLocked: false, reason: null })
  })

  it('locks when an installment is in a closed invoice', () => {
    expect(computeEditLock([inst({ invoiceStatus: 'closed' })])).toEqual({
      financialLocked: true,
      reason: 'invoice_closed',
    })
  })

  it('locks when an invoice is paid (due date passed or settled by payments)', () => {
    expect(computeEditLock([inst({ invoiceStatus: 'paid' })])).toEqual({
      financialLocked: true,
      reason: 'invoice_paid',
    })
  })

  it('locks when an installment itself is marked paid, even in an open invoice', () => {
    expect(computeEditLock([inst({ paidAt: new Date(2026, 11, 1) })]).reason).toBe('invoice_paid')
  })

  it('locks when an installment was anticipated', () => {
    expect(computeEditLock([inst({ anticipated: true })])).toEqual({
      financialLocked: true,
      reason: 'anticipated',
    })
  })

  it('locks a split purchase when only one installment is closed and the others open', () => {
    expect(
      computeEditLock([inst({ invoiceStatus: 'closed' }), inst(), inst()]).financialLocked,
    ).toBe(true)
  })

  it('reports the most specific reason: anticipated, then paid, then closed', () => {
    expect(
      computeEditLock([
        inst({ invoiceStatus: 'closed' }),
        inst({ invoiceStatus: 'paid' }),
        inst({ anticipated: true }),
      ]).reason,
    ).toBe('anticipated')
    expect(
      computeEditLock([inst({ invoiceStatus: 'closed' }), inst({ invoiceStatus: 'paid' })]).reason,
    ).toBe('invoice_paid')
  })

  it('is unlocked for a purchase without installments', () => {
    expect(computeEditLock([]).financialLocked).toBe(false)
  })
})
