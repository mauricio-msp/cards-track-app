import { describe, expect, it } from 'vitest'

import { invoiceBalanceFor, rollInvoiceCredits } from './invoice-credit'

const DEC = { month: 11, year: 2026 }
const JAN = { month: 0, year: 2027 }
const FEB = { month: 1, year: 2027 }

describe('rollInvoiceCredits', () => {
  it('leaves invoices untouched when payments never exceed them', () => {
    expect(
      rollInvoiceCredits([
        { ...DEC, grossTotal: 420000, paymentsTotal: 120000 },
        { ...JAN, grossTotal: 50000, paymentsTotal: 0 },
      ]),
    ).toEqual([
      {
        ...DEC,
        grossTotal: 420000,
        paymentsTotal: 120000,
        creditIn: 0,
        creditOut: 0,
        netTotal: 300000,
      },
      { ...JAN, grossTotal: 50000, paymentsTotal: 0, creditIn: 0, creditOut: 0, netTotal: 50000 },
    ])
  })

  it('carries the excess of a shrunken invoice to the next one (QA BUG-02)', () => {
    // paid 1.500 on December, then a manual closing moved 3.000 to January
    const [dec, jan] = rollInvoiceCredits([
      { ...DEC, grossTotal: 120000, paymentsTotal: 150000 },
      { ...JAN, grossTotal: 300000, paymentsTotal: 0 },
    ])
    expect(dec).toMatchObject({ creditIn: 0, creditOut: 30000, netTotal: 0 })
    expect(jan).toMatchObject({ creditIn: 30000, creditOut: 0, netTotal: 270000 })
  })

  it('keeps carrying while the next invoices are smaller than the credit', () => {
    const [, jan, feb] = rollInvoiceCredits([
      { ...DEC, grossTotal: 0, paymentsTotal: 100000 },
      { ...JAN, grossTotal: 30000, paymentsTotal: 0 },
      { ...FEB, grossTotal: 90000, paymentsTotal: 0 },
    ])
    expect(jan).toMatchObject({ creditIn: 100000, creditOut: 70000, netTotal: 0 })
    expect(feb).toMatchObject({ creditIn: 70000, creditOut: 0, netTotal: 20000 })
  })

  it('combines the credit received with the invoice own payments', () => {
    const [, jan] = rollInvoiceCredits([
      { ...DEC, grossTotal: 100000, paymentsTotal: 130000 },
      { ...JAN, grossTotal: 100000, paymentsTotal: 80000 },
    ])
    expect(jan).toMatchObject({ creditIn: 30000, creditOut: 10000, netTotal: 0 })
  })
})

describe('invoiceBalanceFor', () => {
  it('has no credit when there are no earlier payments', () => {
    expect(invoiceBalanceFor(JAN, [], [{ ...JAN, grossTotal: 300000 }])).toEqual({
      ...JAN,
      grossTotal: 300000,
      paymentsTotal: 0,
      creditIn: 0,
      creditOut: 0,
      netTotal: 300000,
    })
  })

  it('walks every period from the first payment to the target, filling gaps with zero', () => {
    // credit of 900 from October crosses an empty November into December
    const balance = invoiceBalanceFor(
      DEC,
      [{ month: 9, year: 2026, paymentsTotal: 100000 }],
      [
        { month: 9, year: 2026, grossTotal: 10000 },
        { ...DEC, grossTotal: 50000 },
      ],
    )
    expect(balance).toMatchObject({ creditIn: 90000, creditOut: 40000, netTotal: 0 })
  })

  it('ignores payments of later invoices', () => {
    const balance = invoiceBalanceFor(
      DEC,
      [{ ...JAN, paymentsTotal: 999999 }],
      [{ ...DEC, grossTotal: 50000 }],
    )
    expect(balance).toMatchObject({ creditIn: 0, paymentsTotal: 0, netTotal: 50000 })
  })
})
