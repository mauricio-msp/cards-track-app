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

const PERCENT_MAX_DIGITS = 6 // up to 9999,99

/** Masks a percentage typed as digits, two decimals with a comma ("1490" → "14,90"). */
export function applyPercentMask(raw: string): string {
  const digits = raw
    .replace(/\D/g, '')
    .replace(/^0+(?=\d)/, '')
    .slice(0, PERCENT_MAX_DIGITS)
  if (!digits) return ''
  const padded = digits.padStart(3, '0')
  return `${padded.slice(0, -2)},${padded.slice(-2)}`
}

/** "14,90" → 1490 (hundredths of a percent); empty → null. */
export function percentToHundredths(masked: string): number | null {
  const digits = masked.replace(/\D/g, '')
  return digits ? Number(digits) : null
}

/** 1490 → "14,90"; null → "" (input value). */
export function hundredthsToPercentInput(value: number | null): string {
  return value === null ? '' : applyPercentMask(String(value))
}

/** 10000 → "100%", 1490 → "14,9%" (labels; no trailing zeros). */
export function formatPercent(hundredths: number): string {
  return `${(hundredths / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`
}

// Same limits as the api (hundredths of a percent): CDI up to 100% a year, share up to 1000%
const MAX_CDI_ANNUAL_RATE = 10000
const MAX_CDI_PERCENTAGE = 100000

export type YieldRatesError = { field: 'cdiAnnualRate' | 'cdiPercentage'; message: string }

/**
 * Both rates or none: one alone would yield nothing. Returns the field to fix and why, if any
 * (the missing one, or the one out of the api range).
 */
export function checkYieldRates(
  cdiRate: number | null,
  cdiPercentage: number | null,
): YieldRatesError | null {
  if (cdiRate === null && cdiPercentage === null) return null
  const missing = 'Informe o CDI e quanto a reserva rende dele, ou deixe os dois vazios'
  if (cdiRate === null) return { field: 'cdiAnnualRate', message: missing }
  if (cdiPercentage === null) return { field: 'cdiPercentage', message: missing }
  if (cdiRate <= 0 || cdiRate > MAX_CDI_ANNUAL_RATE) {
    return { field: 'cdiAnnualRate', message: 'CDI ao ano deve ficar entre 0,01% e 100%' }
  }
  if (cdiPercentage <= 0 || cdiPercentage > MAX_CDI_PERCENTAGE) {
    return { field: 'cdiPercentage', message: 'Rende do CDI deve ficar entre 0,01% e 1000%' }
  }
  return null
}
