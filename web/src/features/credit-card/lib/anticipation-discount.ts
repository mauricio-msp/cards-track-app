import { formatPrice, formatValueToCents } from '@/lib/utils'

export type AnticipationDiscount = {
  /** Paid amount in cents; undefined when the field is empty (anticipate at full value). */
  paidAmount?: number
  /** Cents saved (full - paid); 0 when not informed. */
  discount: number
  error?: string
}

/**
 * Validates the optional "Valor pago" of an anticipation, mirroring the API rules:
 * empty → full value; otherwise 1 cent per installment ≤ paid ≤ full.
 */
export function computeAnticipationDiscount(
  fullAmount: number,
  paidInput: string,
  installments: number,
): AnticipationDiscount {
  if (!paidInput.trim()) return { discount: 0 }

  const paidAmount = formatValueToCents(paidInput)
  if (paidAmount === null || paidAmount <= 0) {
    return { paidAmount: undefined, discount: 0, error: 'Informe um valor maior que zero' }
  }
  if (paidAmount > fullAmount) {
    return {
      paidAmount,
      discount: 0,
      error: `O valor pago não pode ser maior que ${formatPrice(fullAmount / 100)}`,
    }
  }
  if (paidAmount < installments) {
    return { paidAmount, discount: 0, error: `Valor baixo demais para ${installments} parcela(s)` }
  }

  return { paidAmount, discount: fullAmount - paidAmount }
}
