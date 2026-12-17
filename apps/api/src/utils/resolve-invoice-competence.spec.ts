import { describe, expect, it } from 'vitest'

import { calculateInvoiceCompetence } from './calculate-invoice-competence'
import { resolveInvoiceCompetence } from './resolve-invoice-competence'

const card = { dueDay: 10, closingOffsetDays: 7 } // December/2026 closes on 2026-12-03

const d = (iso: string) => new Date(`${iso}T00:00:00`)

describe('resolveInvoiceCompetence', () => {
  it.each([
    '2026-01-01',
    '2026-02-28',
    '2026-11-25',
    '2026-12-02',
    '2026-12-03',
    '2026-12-10',
    '2026-12-31',
    '2027-01-03',
  ])('matches calculateInvoiceCompetence when there are no manual closings (%s)', iso => {
    for (const c of [
      card,
      { dueDay: 2, closingOffsetDays: 10 },
      { dueDay: 28, closingOffsetDays: 5 },
    ]) {
      expect(resolveInvoiceCompetence(d(iso), c, [])).toEqual(
        calculateInvoiceCompetence(d(iso), c.dueDay, c.closingOffsetDays),
      )
    }
  })

  const decClosedOn28Nov = [{ month: 11, year: 2026, closedAt: '2026-11-28' }]

  it('keeps dates before the manual closing in the closed invoice', () => {
    expect(resolveInvoiceCompetence(d('2026-11-27'), card, decClosedOn28Nov)).toEqual({
      invoiceMonth: 11,
      invoiceYear: 2026,
    })
  })

  it('moves dates on the manual closing day to the next invoice', () => {
    expect(resolveInvoiceCompetence(d('2026-11-28'), card, decClosedOn28Nov)).toEqual({
      invoiceMonth: 0,
      invoiceYear: 2027,
    })
  })

  it('moves dates between the manual and the natural closing to the next invoice', () => {
    expect(resolveInvoiceCompetence(d('2026-12-02'), card, decClosedOn28Nov)).toEqual({
      invoiceMonth: 0,
      invoiceYear: 2027,
    })
  })

  it('ignores manual closings of other invoices', () => {
    const otherClosing = [{ month: 9, year: 2026, closedAt: '2026-09-20' }]
    expect(resolveInvoiceCompetence(d('2026-12-02'), card, otherClosing)).toEqual({
      invoiceMonth: 11,
      invoiceYear: 2026,
    })
  })

  it('follows chained manual closings (C and C+1 both closed)', () => {
    const chained = [
      { month: 11, year: 2026, closedAt: '2026-11-28' },
      { month: 0, year: 2027, closedAt: '2026-11-30' },
    ]
    expect(resolveInvoiceCompetence(d('2026-12-01'), card, chained)).toEqual({
      invoiceMonth: 1,
      invoiceYear: 2027,
    })
    expect(resolveInvoiceCompetence(d('2026-11-29'), card, chained)).toEqual({
      invoiceMonth: 0,
      invoiceYear: 2027,
    })
  })

  it('ignores the time of day of the input date', () => {
    expect(
      resolveInvoiceCompetence(new Date(2026, 10, 28, 23, 30), card, decClosedOn28Nov),
    ).toEqual({ invoiceMonth: 0, invoiceYear: 2027 })
  })
})
