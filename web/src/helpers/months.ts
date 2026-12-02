export const MONTHS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const

/** Select items keyed by the 0-based month index as string. */
export const MONTH_ITEMS: Record<string, string> = Object.fromEntries(
  MONTHS.map((name, index) => [String(index), name]),
)
