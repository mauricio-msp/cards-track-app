import { describe, expect, it } from 'vitest'

import { movedPurchasesText } from './use-invoice-closing'

describe('movedPurchasesText', () => {
  it.each([
    [0, 'Nenhuma compra precisou ser movida.'],
    [1, '1 compra passou para a fatura seguinte.'],
    [3, '3 compras passaram para a fatura seguinte.'],
  ])('%i → %s', (n, text) => {
    expect(
      movedPurchasesText(n, 'passou para a fatura seguinte', 'passaram para a fatura seguinte'),
    ).toBe(text)
  })
})
