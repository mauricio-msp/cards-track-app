import { incomeKeys } from '@/features/projection/hooks/use-income'

/**
 * Query prefixes that change when purchases of any card change (created by a
 * subscription charge, or edited into another month). `['cards']` covers every card
 * query: purchases of all months, totals, limit and invoices.
 */
export const PURCHASE_AFFECTED_KEYS = [
  ['cards'],
  ['credit-cards'],
  ['members'],
  incomeKeys.projection,
  ['total-purchases-amount'],
  ['month-total-purchases-amount'],
  ['month-lowest-purchases-amount'],
  ['month-highest-purchases-amount'],
  ['purchases-trend'],
  ['purchases-years'],
] as const
