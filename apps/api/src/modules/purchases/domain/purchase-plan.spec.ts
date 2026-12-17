import { describe, expect, it } from 'vitest'

import {
  groupPurchaseByRecurrence,
  InvalidInstallmentRangeError,
  type MemberShareInput,
  planMemberShares,
} from './purchase-plan'

const member = (overrides: Partial<MemberShareInput> = {}): MemberShareInput => ({
  id: 'm-1',
  name: 'Ana',
  amount: 30000,
  ...overrides,
})

describe('planMemberShares', () => {
  it('spreads installments over consecutive invoices, crossing the year', () => {
    const [share] = planMemberShares({
      firstInvoice: { month: 10, year: 2026 },
      installmentsCount: 3,
      members: [member()],
    })

    expect(share).toEqual({
      memberId: 'm-1',
      amount: 30000,
      installmentAmount: 10000,
      startInstallment: 1,
      endInstallment: 3,
      installments: [
        { number: 1, month: 10, year: 2026, amount: 10000 },
        { number: 2, month: 11, year: 2026, amount: 10000 },
        { number: 3, month: 0, year: 2027, amount: 10000 },
      ],
    })
  })

  it('bills only the member range and owes only its installments', () => {
    const [share] = planMemberShares({
      firstInvoice: { month: 0, year: 2027 },
      installmentsCount: 4,
      members: [member({ amount: 40000, startInstallment: 2, endInstallment: 3 })],
    })

    expect(share).toMatchObject({ amount: 20000, startInstallment: 2, endInstallment: 3 })
    expect(share.installments.map(i => [i.number, i.month])).toEqual([
      [2, 1],
      [3, 2],
    ])
  })

  it('rounds the per-installment value', () => {
    const [share] = planMemberShares({
      firstInvoice: { month: 0, year: 2027 },
      installmentsCount: 3,
      members: [member({ amount: 10000 })],
    })
    expect(share.installmentAmount).toBe(3333)
    expect(share.amount).toBe(9999)
  })

  it('plans each member independently', () => {
    const shares = planMemberShares({
      firstInvoice: { month: 5, year: 2026 },
      installmentsCount: 1,
      members: [member({ id: 'm-1', amount: 1000 }), member({ id: 'm-2', amount: 2500 })],
    })
    expect(shares.map(s => [s.memberId, s.amount])).toEqual([
      ['m-1', 1000],
      ['m-2', 2500],
    ])
  })

  it.each([
    { startInstallment: 3, endInstallment: 2 },
    { startInstallment: 1, endInstallment: 5 },
    { startInstallment: 0, endInstallment: 2 },
  ])('rejects an invalid range %o', range => {
    expect(() =>
      planMemberShares({
        firstInvoice: { month: 0, year: 2027 },
        installmentsCount: 4,
        members: [member(range)],
      }),
    ).toThrow(new InvalidInstallmentRangeError('Ana'))
  })
})

describe('groupPurchaseByRecurrence', () => {
  const members = [member({ id: 'm-1', amount: 3990 }), member({ id: 'm-2', amount: 2000 })]

  it('keeps a regular purchase as a single purchase shared by all members', () => {
    expect(groupPurchaseByRecurrence({ members, installmentsCount: 1, recurring: false })).toEqual([
      { members, subscription: null },
    ])
  })

  it('splits a recurring purchase into one purchase and subscription per member', () => {
    expect(groupPurchaseByRecurrence({ members, installmentsCount: 1, recurring: true })).toEqual([
      { members: [members[0]], subscription: { memberId: 'm-1', amount: 3990 } },
      { members: [members[1]], subscription: { memberId: 'm-2', amount: 2000 } },
    ])
  })

  it('keeps a recurring purchase with one member as a single purchase', () => {
    expect(
      groupPurchaseByRecurrence({ members: [members[0]], installmentsCount: 1, recurring: true }),
    ).toEqual([{ members: [members[0]], subscription: { memberId: 'm-1', amount: 3990 } }])
  })
})
