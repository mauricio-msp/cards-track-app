import { describe, expect, it } from 'vitest'

import { computeInvoiceStatus } from './invoice-status'

// December/2026 invoice: due 2026-12-10, natural closing 2026-12-03
const base = {
  month: 11,
  year: 2026,
  card: { dueDay: 10, closingOffsetDays: 7 },
  closedAt: null,
  grossTotal: 420000,
  paymentsTotal: 0,
}

const at = (iso: string) => new Date(`${iso}T12:00:00`)

describe('computeInvoiceStatus', () => {
  it('is open before the natural closing date', () => {
    expect(computeInvoiceStatus({ ...base, today: at('2026-12-02') })).toEqual({
      status: 'open',
      dueDate: '2026-12-10',
      closingDate: '2026-12-03',
      naturalClosingDate: '2026-12-03',
      closedManually: false,
    })
  })

  it('is closed from the natural closing date until the due date', () => {
    expect(computeInvoiceStatus({ ...base, today: at('2026-12-03') }).status).toBe('closed')
    expect(computeInvoiceStatus({ ...base, today: at('2026-12-10') }).status).toBe('closed')
  })

  it('is closed after a manual closing, exposing the manual date', () => {
    const result = computeInvoiceStatus({
      ...base,
      closedAt: '2026-11-28',
      today: at('2026-11-30'),
    })
    expect(result).toMatchObject({
      status: 'closed',
      closingDate: '2026-11-28',
      naturalClosingDate: '2026-12-03',
      closedManually: true,
    })
  })

  it('is paid once the due date has passed', () => {
    expect(computeInvoiceStatus({ ...base, today: at('2026-12-11') }).status).toBe('paid')
  })

  it('is paid when partial payments cover the gross total', () => {
    expect(
      computeInvoiceStatus({ ...base, paymentsTotal: 420000, today: at('2026-12-01') }).status,
    ).toBe('paid')
  })

  it('stays open when partial payments do not cover the gross total', () => {
    expect(
      computeInvoiceStatus({ ...base, paymentsTotal: 120000, today: at('2026-12-01') }).status,
    ).toBe('open')
  })

  it('does not treat an empty invoice as paid before the due date', () => {
    expect(computeInvoiceStatus({ ...base, grossTotal: 0, today: at('2026-12-01') }).status).toBe(
      'open',
    )
  })

  it('is paid when a manually closed invoice is fully covered by partial payments', () => {
    expect(
      computeInvoiceStatus({
        ...base,
        closedAt: '2026-11-28',
        paymentsTotal: 420000,
        today: at('2026-11-30'),
      }).status,
    ).toBe('paid')
  })

  it('stays closed after the natural closing date when it was closed manually', () => {
    expect(
      computeInvoiceStatus({ ...base, closedAt: '2026-11-28', today: at('2026-12-05') }),
    ).toMatchObject({ status: 'closed', closingDate: '2026-11-28', closedManually: true })
  })
})
