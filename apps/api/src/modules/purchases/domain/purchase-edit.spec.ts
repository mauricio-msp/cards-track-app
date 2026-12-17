import { describe, expect, it } from 'vitest'

import { editShapeIssues, hasFinancialChange, type PurchaseEditInput } from './purchase-edit'

const current = {
  purchaseDate: '2026-12-15',
  installmentsCount: 3,
  members: [
    { memberId: 'm-1', installmentAmount: 10000, startInstallment: 1, endInstallment: 3 },
    { memberId: 'm-2', installmentAmount: 5000, startInstallment: 2, endInstallment: 3 },
  ],
}

const input = (overrides: Partial<PurchaseEditInput> = {}): PurchaseEditInput => ({
  description: 'Notebook',
  category: 'Eletrônicos',
  purchaseDate: '2026-12-15',
  installmentsCount: 3,
  members: [
    { id: 'm-1', name: 'Ana', amount: 30000, startInstallment: 1, endInstallment: 3 },
    { id: 'm-2', name: 'Bia', amount: 15000, startInstallment: 2, endInstallment: 3 },
  ],
  ...overrides,
})

describe('hasFinancialChange', () => {
  it('is false when only text fields change', () => {
    expect(hasFinancialChange(current, input({ description: 'Outro', category: 'Casa' }))).toBe(
      false,
    )
  })

  it('ignores the members order and an ISO timestamp on the same day', () => {
    const same = input({
      purchaseDate: '2026-12-15T03:00:00.000Z',
      members: [...input().members].reverse(),
    })
    expect(hasFinancialChange(current, same)).toBe(false)
  })

  it('treats a missing range as the full range', () => {
    const fullRange = { ...current, members: [current.members[0]] }
    const noRange = input({ members: [{ id: 'm-1', name: 'Ana', amount: 30000 }] })
    expect(hasFinancialChange(fullRange, noRange)).toBe(false)
  })

  it.each([
    ['date', { purchaseDate: '2026-12-16' }],
    ['installments count', { installmentsCount: 4 }],
    [
      'amount',
      {
        members: [
          { id: 'm-1', name: 'Ana', amount: 33000, startInstallment: 1, endInstallment: 3 },
          { id: 'm-2', name: 'Bia', amount: 15000, startInstallment: 2, endInstallment: 3 },
        ],
      },
    ],
    [
      'range',
      {
        members: [
          { id: 'm-1', name: 'Ana', amount: 30000, startInstallment: 1, endInstallment: 3 },
          { id: 'm-2', name: 'Bia', amount: 15000, startInstallment: 1, endInstallment: 3 },
        ],
      },
    ],
    ['removed member', { members: [input().members[0]] }],
    [
      'swapped member',
      {
        members: [
          input().members[0],
          { id: 'm-3', name: 'Caio', amount: 15000, startInstallment: 2, endInstallment: 3 },
        ],
      },
    ],
  ] as const)('is true when the %s changes', (_label, overrides) => {
    expect(hasFinancialChange(current, input(overrides as Partial<PurchaseEditInput>))).toBe(true)
  })
})

describe('editShapeIssues', () => {
  const owner = [{ memberId: 'm-1' }]
  const regular = { kind: 'purchase' as const, subscriptionId: null, members: owner }
  const charge = { kind: 'purchase' as const, subscriptionId: 'sub-1', members: owner }
  const loan = { kind: 'loan' as const, subscriptionId: null, members: owner }

  it('accepts any shape for a regular purchase', () => {
    expect(editShapeIssues(regular, input())).toEqual([])
  })

  it('keeps a subscription charge single-member and single-installment', () => {
    expect(editShapeIssues(charge, input())).toEqual([
      { path: ['installmentsCount'], message: 'Assinatura recorrente não pode ser parcelada' },
      { path: ['members'], message: 'Cobrança de assinatura deve ter exatamente um membro' },
    ])
    expect(
      editShapeIssues(
        charge,
        input({ installmentsCount: 1, members: [{ id: 'm-1', name: 'Ana', amount: 4590 }] }),
      ),
    ).toEqual([])
  })

  // RF-24: a subscription charge never loses its member, not even by swapping it.
  it('refuses to swap the member of a subscription charge', () => {
    expect(
      editShapeIssues(
        charge,
        input({ installmentsCount: 1, members: [{ id: 'm-2', name: 'Bia', amount: 4590 }] }),
      ),
    ).toEqual([
      {
        path: ['members'],
        message:
          'O membro de uma cobrança de assinatura não pode ser trocado - altere o membro na própria assinatura',
      },
    ])
  })

  it('still lets a regular purchase swap members', () => {
    expect(
      editShapeIssues(regular, input({ members: [{ id: 'm-2', name: 'Bia', amount: 4590 }] })),
    ).toEqual([])
  })

  it('applies the loan rules to a loan', () => {
    expect(editShapeIssues(loan, input())).toEqual([
      { path: ['members'], message: 'Empréstimo deve ter exatamente um membro' },
    ])
    expect(
      editShapeIssues(
        loan,
        input({ installmentsCount: 10, members: [{ id: 'm-1', name: 'Ana', amount: 572430 }] }),
      ),
    ).toEqual([])
  })
})
