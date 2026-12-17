import { describe, expect, it } from 'vitest'

import { type BuildPurchasePayloadInput, buildPurchasePayload } from './build-purchase-payload'

const base: BuildPurchasePayloadInput = {
  cardId: 'card-1',
  description: 'Empréstimo pessoal Nubank',
  category: 'Empréstimo',
  purchaseDate: new Date(2026, 11, 21),
  installmentsCount: 10,
  members: [{ id: 'm-1', name: 'Titular', amount: '572,43', startInstallment: 1 }],
  kind: 'loan',
  isRecurring: false,
}

describe('buildPurchasePayload', () => {
  it('loan: sends installment × count as the member total and kind loan', () => {
    const payload = buildPurchasePayload(base)

    expect(payload.kind).toBe('loan')
    expect(payload.installmentsCount).toBe(10)
    expect(payload.members).toEqual([{ id: 'm-1', name: 'Titular', amount: 572430 }])
    expect(payload.purchaseDate).toEqual(new Date(2026, 11, 21))
  })

  it('loan: never recurring and without per-member installment range', () => {
    const payload = buildPurchasePayload({ ...base, isRecurring: true, billingDay: 21 })

    expect(payload.isRecurring).toBe(false)
    expect(payload.billingDay).toBeUndefined()
    expect(payload.members[0]).not.toHaveProperty('startInstallment')
    expect(payload.members[0]).not.toHaveProperty('endInstallment')
  })

  it('purchase: keeps the current payload (range defaults to the last installment)', () => {
    const payload = buildPurchasePayload({
      ...base,
      kind: 'purchase',
      installmentsCount: 3,
      members: [{ id: 'm-1', name: 'Ana', amount: '100,00', startInstallment: 1 }],
    })

    expect(payload.kind).toBe('purchase')
    expect(payload.members).toEqual([
      { id: 'm-1', name: 'Ana', amount: 30000, startInstallment: 1, endInstallment: 3 },
    ])
  })

  it('purchase: recurring keeps billingDay', () => {
    const payload = buildPurchasePayload({
      ...base,
      kind: 'purchase',
      installmentsCount: 1,
      isRecurring: true,
      billingDay: 15,
    })

    expect(payload.isRecurring).toBe(true)
    expect(payload.billingDay).toBe(15)
  })
})
