import { describe, expect, it, vi } from 'vitest'

vi.mock('@/features/fixed-expenses/components/fixed-expense-detail-page', () => ({
  FixedExpenseDetailPage: () => null,
}))
vi.mock('@/features/fixed-expenses/components/fixed-expenses-boundary', () => ({
  FixedExpenseDetailSkeleton: () => null,
  FixedExpensesBoundary: () => null,
}))

const { Route } = await import('./$id')

describe('/_app/fixed-expenses/$id breadcrumb', () => {
  // Regression BUG-05: a string crumb links to the current path, so "Despesas fixas" pointed to
  // the schedule page itself
  it('links the "Despesas fixas" crumb to the list page', () => {
    const loader = Route.options.loader as () => { crumbs: unknown[] }
    expect(loader().crumbs).toEqual([
      { label: 'Despesas fixas', to: '/fixed-expenses' },
      'Cronograma',
    ])
  })
})
