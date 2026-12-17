import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs'

export function usePurchasesFilter() {
  const [{ month, year, search }, setFilters] = useQueryStates({
    month: parseAsInteger,
    year: parseAsInteger,
    search: parseAsString.withDefault(''),
  })

  const activeCount =
    (month !== null ? 1 : 0) + (year !== null ? 1 : 0) + (search.trim() !== '' ? 1 : 0)

  return {
    month: month ?? undefined,
    year: year ?? undefined,
    search,
    activeCount,
    setMonth: (value: number) => setFilters({ month: value }),
    setYear: (value: number) => setFilters({ year: value }),
    setSearch: (value: string) => setFilters({ search: value }),
    clearMonth: () => setFilters({ month: null }),
    clearYear: () => setFilters({ year: null }),
    clearFilters: () => setFilters({ month: null, year: null, search: null }),
  }
}
