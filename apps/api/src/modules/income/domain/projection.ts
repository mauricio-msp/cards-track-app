import type { ExtraIncomeKind } from '@/db/schema'
import type { Payslip, TaxSettings } from '@/modules/income/domain/payroll-taxes'
import { computeMonthPayslip } from '@/modules/income/domain/vacation'

export type MonthRef = { month: number; year: number } // month is 0-based

export type SalaryVersion = { grossAmount: number; effectiveMonth: number; effectiveYear: number }

/** Extra income as stored: month/year of receipt plus an optional day (default by kind). */
export type ExtraIncomeEntry = MonthRef & {
  id: string
  kind: ExtraIncomeKind
  description: string | null
  amount: number
  /** Day of the month it is received; null = default by kind (see defaultExtraDate) */
  receivedDay: number | null
  /** Vacation period (kind = vacation): paid 2 days before the start */
  startDate: string | null
  endDate: string | null
}

const monthIndex = ({ month, year }: MonthRef) => year * 12 + month

export function shiftMonth({ month, year }: MonthRef, delta: number): MonthRef {
  const index = year * 12 + month + delta
  return { month: ((index % 12) + 12) % 12, year: Math.floor(index / 12) }
}

export function monthSequence(startMonth: number, startYear: number, count: number): MonthRef[] {
  const start = startYear * 12 + startMonth
  return Array.from({ length: count }, (_, i) => ({
    month: (start + i) % 12,
    year: Math.floor((start + i) / 12),
  }))
}

/** Latest salary version effective on/before the month, or null when none applies yet. */
export function salaryVersionFor(
  month: number,
  year: number,
  salaries: SalaryVersion[],
): SalaryVersion | null {
  const target = monthIndex({ month, year })
  return salaries.reduce<SalaryVersion | null>((latest, s) => {
    const index = monthIndex({ month: s.effectiveMonth, year: s.effectiveYear })
    if (index > target) return latest
    if (!latest) return s
    return index > monthIndex({ month: latest.effectiveMonth, year: latest.effectiveYear })
      ? s
      : latest
  }, null)
}

/** Payslip of a month (gross → INSS → IRRF → fixed deductions); zeros before any salary. */
export function payslipFor(
  month: number,
  year: number,
  salaries: SalaryVersion[],
  deductionsTotal: number,
  taxes: TaxSettings,
  vacationDaysInMonth = 0,
): Payslip & { workedDays: number } {
  const version = salaryVersionFor(month, year, salaries)
  if (!version) return { gross: 0, inss: 0, irrf: 0, deductions: 0, net: 0, workedDays: 30 }
  return computeMonthPayslip(version.grossAmount, deductionsTotal, year, taxes, vacationDaysInMonth)
}
