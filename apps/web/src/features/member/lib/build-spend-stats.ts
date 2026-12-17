export type SpendSource = {
  key: string
  name: string
  amount: number // cents
  color: string
}

export type SpendStat = SpendSource & { percentage: number }

/** Neutral color for spend that is not tied to a card brand (fixed expenses). */
export const FIXED_EXPENSE_COLOR = '#64748b'

/**
 * Month total for the member header plus each source's share of it. Cards and fixed expenses are
 * summed together so the header reflects everything due in the month; zero-share sources are dropped.
 */
export function buildSpendStats(sources: SpendSource[]): { total: number; stats: SpendStat[] } {
  const total = sources.reduce((sum, source) => sum + source.amount, 0)

  const stats = sources
    .map(source => ({
      ...source,
      percentage: total > 0 ? Math.round((source.amount / total) * 100) : 0,
    }))
    .filter(stat => stat.percentage > 0)
    .sort((a, b) => b.amount - a.amount)

  return { total, stats }
}
