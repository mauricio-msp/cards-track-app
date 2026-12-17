import type { ExtraIncomeKind, Salary } from '@/features/projection/api/schemas'

export type MonthRef = { month: number; year: number } // month 0-based

const monthIndex = ({ month, year }: MonthRef) => year * 12 + month

/** Salary version effective in the month (latest version on/before it), or null if none. */
export function salaryFor(ref: MonthRef, salaries: Salary[]): Salary | null {
  return salaries.reduce<Salary | null>((latest, salary) => {
    const index = monthIndex({ month: salary.effectiveMonth, year: salary.effectiveYear })
    if (index > monthIndex(ref)) return latest
    if (!latest) return salary
    return index > monthIndex({ month: latest.effectiveMonth, year: latest.effectiveYear })
      ? salary
      : latest
  }, null)
}

export type ExtraIncomeSuggestion = { month: number; year: number; amount: number }
export type ThirteenthInstallment = 1 | 2

/** Best guess for an existing 13º entry: December entries are the 2nd installment. */
export function thirteenthInstallmentOf(month: number): ThirteenthInstallment {
  return month === 11 ? 2 : 1
}

/**
 * Suggested entries for an extra income (RF-5), all editable. Net amounts come from the api,
 * which applies INSS/IRRF to the salary version in force:
 * - 13º: one installment at a time, in the chosen month (default Nov for the 1st, Dec for the
 *   2nd) - 1st = gross half, 2nd = half minus INSS/IRRF of the whole 13º;
 * - férias: estimated by the api from the period (see useVacationEstimate);
 * - saque-aniversário / outro: no suggestion (user informs the amount).
 */
export function suggestExtraIncome(
  kind: ExtraIncomeKind,
  ref: MonthRef,
  salaries: Salary[],
  thirteenthInstallment: ThirteenthInstallment = 1,
): ExtraIncomeSuggestion[] {
  switch (kind) {
    case 'thirteenth': {
      const salary = salaryFor(ref, salaries)
      if (!salary) return []
      const { thirteenthFirst, thirteenthSecond } = salary.estimates
      return [{ ...ref, amount: thirteenthInstallment === 1 ? thirteenthFirst : thirteenthSecond }]
    }
    default:
      return []
  }
}
