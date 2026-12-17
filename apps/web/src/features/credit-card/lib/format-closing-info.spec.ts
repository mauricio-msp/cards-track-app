import { describe, expect, it } from 'vitest'

import { formatClosingInfo } from './format-closing-info'

const today = new Date(2026, 11, 1, 15, 30) // 01/12/2026, afternoon

describe('formatClosingInfo', () => {
  it('counts the days until an open invoice closes', () => {
    expect(
      formatClosingInfo(
        { status: 'open', closingDate: '2026-12-13', closedManually: false },
        today,
      ),
    ).toBe('Fecha em 12 dias (13/12)')
  })

  it('says tomorrow for an invoice closing the next day', () => {
    expect(
      formatClosingInfo(
        { status: 'open', closingDate: '2026-12-02', closedManually: false },
        today,
      ),
    ).toBe('Fecha amanhã (02/12)')
  })

  it('says today for an invoice closing today', () => {
    expect(
      formatClosingInfo(
        { status: 'open', closingDate: '2026-12-01', closedManually: false },
        today,
      ),
    ).toBe('Fecha hoje')
  })

  it('shows when a closed invoice closed', () => {
    expect(
      formatClosingInfo(
        { status: 'closed', closingDate: '2026-11-28', closedManually: false },
        today,
      ),
    ).toBe('Fechou em 28/11')
  })

  it('flags a manual closing', () => {
    expect(
      formatClosingInfo(
        { status: 'closed', closingDate: '2026-11-28', closedManually: true },
        today,
      ),
    ).toBe('Fechou em 28/11 · manual')
  })

  it('keeps the closing date for paid invoices', () => {
    expect(
      formatClosingInfo(
        { status: 'paid', closingDate: '2026-11-03', closedManually: false },
        today,
      ),
    ).toBe('Fechou em 03/11')
  })

  it('counts across months and years', () => {
    expect(
      formatClosingInfo(
        { status: 'open', closingDate: '2027-01-03', closedManually: false },
        new Date(2026, 11, 30),
      ),
    ).toBe('Fecha em 4 dias (03/01)')
  })
})
