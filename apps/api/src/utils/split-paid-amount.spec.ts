import { describe, expect, it } from 'vitest'

import { splitPaidAmount } from './split-paid-amount'

const sum = (rows: { amount: number }[]) => rows.reduce((acc, r) => acc + r.amount, 0)

describe('splitPaidAmount', () => {
  it('splits so the amounts sum exactly to the paid value', () => {
    const rows = [
      { id: 'a', number: 3 },
      { id: 'b', number: 4 },
      { id: 'c', number: 5 },
    ]
    const result = splitPaidAmount(160000, rows)

    expect(sum(result)).toBe(160000)
    expect(result).toEqual([
      { id: 'a', amount: 53333 },
      { id: 'b', amount: 53333 },
      { id: 'c', amount: 53334 },
    ])
  })

  it('puts the remainder on the highest number even when input is reversed (tail mode)', () => {
    const rows = [
      { id: 'i-10', number: 10 },
      { id: 'i-9', number: 9 },
      { id: 'i-8', number: 8 },
    ]
    const result = splitPaidAmount(100, rows)

    expect(result).toEqual([
      { id: 'i-10', amount: 34 },
      { id: 'i-9', amount: 33 },
      { id: 'i-8', amount: 33 },
    ])
  })

  it('assigns everything to a single installment', () => {
    expect(splitPaidAmount(50000, [{ id: 'x', number: 7 }])).toEqual([{ id: 'x', amount: 50000 }])
  })

  it('splits evenly when divisible', () => {
    const result = splitPaidAmount(30000, [
      { id: 'a', number: 1 },
      { id: 'b', number: 2 },
    ])
    expect(result.map(r => r.amount)).toEqual([15000, 15000])
  })

  it('returns empty for no rows', () => {
    expect(splitPaidAmount(100, [])).toEqual([])
  })
})
