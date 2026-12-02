import {
  computeInss,
  computeIrrf,
  type Payslip,
  type TaxSettings,
} from '@/modules/income/domain/payroll-taxes'

/**
 * CLT vacation rules used by the projection (commercial month of 30 days):
 * - vacation pay = gross × days / 30 × 4/3 (salary of the days + constitutional 1/3), with its own
 *   INSS and IRRF, paid up to 2 days before the start (Art. 145 CLT) → that is the payment month;
 * - each month touched by the vacation pays salary only for 30 − vacation days in that month;
 * - the month's INSS covers salary + vacation of the same month together (up to the ceiling), so the
 *   payslip deducts the total minus what the vacation receipt already withheld.
 */

export const MAX_VACATION_DAYS = 30
const PAYMENT_DAYS_BEFORE_START = 2

const toUtc = (isoDate: string) => new Date(`${isoDate}T00:00:00Z`)
const DAY_MS = 24 * 60 * 60 * 1000

/** Calendar days between start and end, inclusive. */
export function vacationDays(startDate: string, endDate: string): number {
  return Math.round((toUtc(endDate).getTime() - toUtc(startDate).getTime()) / DAY_MS) + 1
}

/** Date the vacation is paid: 2 days before the start (YYYY-MM-DD). */
export function vacationPaymentDate(startDate: string): string {
  return new Date(toUtc(startDate).getTime() - PAYMENT_DAYS_BEFORE_START * DAY_MS)
    .toISOString()
    .slice(0, 10)
}

/** Month (0-based) in which the vacation is paid: 2 days before the start. */
export function vacationPaymentMonth(startDate: string): { month: number; year: number } {
  const payment = new Date(toUtc(startDate).getTime() - PAYMENT_DAYS_BEFORE_START * DAY_MS)
  return { month: payment.getUTCMonth(), year: payment.getUTCFullYear() }
}

/** Vacation days falling in each calendar month, keyed "year-month" (month 0-based). */
export function vacationDaysByMonth(startDate: string, endDate: string): Map<string, number> {
  const days = new Map<string, number>()
  const end = toUtc(endDate).getTime()
  for (let t = toUtc(startDate).getTime(); t <= end; t += DAY_MS) {
    const d = new Date(t)
    const key = `${d.getUTCFullYear()}-${d.getUTCMonth()}`
    days.set(key, (days.get(key) ?? 0) + 1)
  }
  return days
}

/** Gross of the vacation (days + 1/3). */
export function vacationGross(monthlyGross: number, days: number): number {
  return Math.round(((monthlyGross * days) / 30) * (4 / 3))
}

export type VacationPay = { days: number; gross: number; inss: number; irrf: number; net: number }

/** Suggested net of the vacation receipt (taxed apart from the month's salary). */
export function computeVacationPay(
  monthlyGross: number,
  days: number,
  year: number,
  { calculateTaxes, dependents }: TaxSettings,
): VacationPay {
  const gross = vacationGross(monthlyGross, days)
  const inss = calculateTaxes ? computeInss(gross, year) : 0
  const irrf = calculateTaxes ? computeIrrf(gross, inss, dependents, year) : 0
  return { days, gross, inss, irrf, net: gross - inss - irrf }
}

/**
 * Regular payslip of a month with `vacationDaysInMonth` days of vacation: salary of the worked days,
 * INSS completing the month's total (salary + vacation share) beyond what the vacation receipt took.
 */
export function computeMonthPayslip(
  monthlyGross: number,
  deductions: number,
  year: number,
  taxes: TaxSettings,
  vacationDaysInMonth = 0,
): Payslip & { workedDays: number } {
  const vacationShare = Math.min(MAX_VACATION_DAYS, Math.max(0, vacationDaysInMonth))
  const workedDays = 30 - vacationShare
  const gross = Math.round((monthlyGross * workedDays) / 30)

  let inss = 0
  let irrf = 0
  if (taxes.calculateTaxes) {
    const vacationShareGross = vacationGross(monthlyGross, vacationShare)
    const monthInss = computeInss(gross + vacationShareGross, year)
    inss = Math.max(0, monthInss - (vacationShare > 0 ? computeInss(vacationShareGross, year) : 0))
    irrf = computeIrrf(gross, inss, taxes.dependents, year)
  }

  return { gross, inss, irrf, deductions, net: gross - inss - irrf - deductions, workedDays }
}
