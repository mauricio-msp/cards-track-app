export type ElapsedInstallmentsInput = {
  /** Lowest natural (non-anticipated) installment number present in the viewed invoice. */
  minNonAnticipated: number | null
  /** Lowest installment number of any row present in the viewed invoice (fallback). */
  minAll: number
  /**
   * How many installments of this purchase-member were anticipated (pulled) into
   * an invoice whose competence is *strictly earlier* than the viewed one. These
   * were already billed, so they count toward progress even though they don't
   * appear in the viewed invoice.
   */
  anticipatedEarlierCount: number
}

/**
 * Installments already billed through the viewed competence.
 *
 * The base is the natural installment number showing in the viewed invoice
 * (`minNonAnticipated`, falling back to `minAll` when the invoice only holds
 * anticipated rows). Any installment that was anticipated into an earlier month
 * has already been paid, so it is added on top — keeping the count in sync with
 * the issuer's statement (e.g. Nubank showing "3 de 10").
 */
export function computeElapsedInstallments({
  minNonAnticipated,
  minAll,
  anticipatedEarlierCount,
}: ElapsedInstallmentsInput): number {
  const base = minNonAnticipated ?? minAll
  return base + anticipatedEarlierCount
}

export type RemainingInstallmentsInput = ElapsedInstallmentsInput & {
  installmentsCount: number
  /** Anticipated installments sitting in the viewed invoice itself. */
  anticipatedInViewedCount: number
}

/**
 * Installments still to be billed after the viewed competence.
 *
 * `elapsed` counts the natural installment of the viewed invoice plus those
 * anticipated into earlier months; installments anticipated into the viewed
 * invoice are billed now too, so they are also deducted (e.g. 10x, #1 natural +
 * #8–#10 anticipated into the same invoice → 6 remaining, not 9).
 * When the invoice holds only anticipated rows, `elapsed` already falls back to
 * their lowest number, so they are not deducted twice.
 */
export function computeRemainingInstallments(input: RemainingInstallmentsInput): number {
  const elapsed = computeElapsedInstallments(input)
  const billedNowAnticipated = input.minNonAnticipated === null ? 0 : input.anticipatedInViewedCount
  return Math.max(input.installmentsCount - elapsed - billedNowAnticipated, 0)
}
