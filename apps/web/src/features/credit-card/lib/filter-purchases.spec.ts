import { describe, expect, it } from 'vitest'

import {
  filterPurchasesBySearch,
  normalizeText,
  purchaseMatchesSearch,
  type SearchablePurchase,
} from './filter-purchases'

function makePurchase(overrides: Partial<SearchablePurchase> = {}): SearchablePurchase {
  return {
    description: 'Compra genérica',
    category: null,
    members: [],
    ...overrides,
  }
}

const purchases: SearchablePurchase[] = [
  makePurchase({ description: 'Mercado Livre', category: 'Compras', members: [{ name: 'Ana' }] }),
  makePurchase({
    description: 'Café da manhã',
    category: 'Alimentação',
    members: [{ name: 'Bruno' }],
  }),
  makePurchase({
    description: 'Uber para o trabalho',
    category: null,
    members: [{ name: 'Ana' }, { name: 'Carla' }],
  }),
]

describe('normalizeText', () => {
  it('remove acento e caixa', () => {
    expect(normalizeText('Café')).toBe('cafe')
    expect(normalizeText('ALIMENTAÇÃO')).toBe('alimentacao')
  })
})

describe('filterPurchasesBySearch', () => {
  it('termo vazio retorna todos', () => {
    expect(filterPurchasesBySearch(purchases, '')).toHaveLength(3)
    expect(filterPurchasesBySearch(purchases, '   ')).toHaveLength(3)
  })

  it('casa na descrição (case-insensitive)', () => {
    const result = filterPurchasesBySearch(purchases, 'MERCADO')
    expect(result).toHaveLength(1)
    expect(result[0].description).toBe('Mercado Livre')
  })

  it('casa insensível a acento', () => {
    const result = filterPurchasesBySearch(purchases, 'cafe')
    expect(result).toHaveLength(1)
    expect(result[0].description).toBe('Café da manhã')
  })

  it('casa na categoria e trata category null', () => {
    expect(filterPurchasesBySearch(purchases, 'alimentacao')).toHaveLength(1)
    // 'Uber' tem category null - não deve quebrar e casa pela descrição
    expect(filterPurchasesBySearch(purchases, 'uber')).toHaveLength(1)
  })

  it('casa no nome de um membro', () => {
    const result = filterPurchasesBySearch(purchases, 'ana')
    expect(result).toHaveLength(2)
  })

  it('termo sem correspondência retorna vazio', () => {
    expect(filterPurchasesBySearch(purchases, 'inexistente')).toEqual([])
  })

  it('casa por substring no meio da palavra', () => {
    const result = filterPurchasesBySearch(purchases, 'cado')
    expect(result).toHaveLength(1)
    expect(result[0].description).toBe('Mercado Livre')
  })
})

describe('purchaseMatchesSearch', () => {
  it('retorna true para termo vazio', () => {
    expect(purchaseMatchesSearch(makePurchase(), '')).toBe(true)
  })
})
