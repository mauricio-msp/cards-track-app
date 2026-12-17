import { useSuspenseQuery } from '@tanstack/react-query'

import { getInvoice } from '@/features/credit-card/api/get-invoice'
import { usePurchasesFilter } from '@/hooks/use-purchases-filter'

export const invoiceKeys = {
  /** Every invoice query of the card (all periods) - for invalidation */
  all: (cardId: string) => ['cards', cardId, 'invoice'] as const,
  period: (cardId: string, month?: number, year?: number) =>
    ['cards', cardId, 'invoice', month, year] as const,
  closePreview: (cardId: string) => ['cards', cardId, 'invoice', 'close-preview'] as const,
}

/** Invoice of the period selected in the purchases filter (defaults to the current one). */
export function useInvoice(cardId: string) {
  const { month, year } = usePurchasesFilter()

  return useSuspenseQuery({
    queryKey: invoiceKeys.period(cardId, month, year),
    queryFn: () => getInvoice({ cardId, month, year }),
    select: data => data.invoice,
    refetchOnWindowFocus: false,
  })
}
