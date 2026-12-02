/**
 * Brazilian payroll withholdings for CLT employees (values in cents).
 *
 * - INSS 2026: Portaria Interministerial MPS/MF nº 13/2026 — progressive brackets up to the ceiling.
 * - IRRF: monthly progressive table in force since May/2025 plus the monthly reduction of
 *   Lei 15.270/2025 (zero tax up to R$ 5.000; decreasing reduction up to R$ 7.350).
 *
 * Tables are versioned by year; a year without its own table uses the latest earlier one.
 */

type InssTable = { brackets: { upTo: number; rate: number }[] } // upTo = bracket ceiling (cents)
type IrrfTable = {
  brackets: { upTo: number; rate: number; deduction: number }[]
  dependentDeduction: number
  simplifiedDiscount: number
  reduction: {
    fullUpTo: number // income up to this gets `fullMax` (limited to the tax)
    fullMax: number
    partialUpTo: number // income up to this gets `base - factor × income`
    base: number
    factor: number
  }
}

const INSS_TABLES: Record<number, InssTable> = {
  2026: {
    brackets: [
      { upTo: 162100, rate: 0.075 },
      { upTo: 290284, rate: 0.09 },
      { upTo: 435427, rate: 0.12 },
      { upTo: 847555, rate: 0.14 },
    ],
  },
}

const IRRF_TABLES: Record<number, IrrfTable> = {
  2026: {
    brackets: [
      { upTo: 242880, rate: 0, deduction: 0 },
      { upTo: 282665, rate: 0.075, deduction: 18216 },
      { upTo: 375105, rate: 0.15, deduction: 39416 },
      { upTo: 466468, rate: 0.225, deduction: 67549 },
      { upTo: Number.POSITIVE_INFINITY, rate: 0.275, deduction: 90873 },
    ],
    dependentDeduction: 18959,
    simplifiedDiscount: 60720,
    reduction: {
      fullUpTo: 500000,
      fullMax: 31289,
      partialUpTo: 735000,
      base: 97862,
      factor: 0.133145,
    },
  },
}

function tableFor<T>(tables: Record<number, T>, year: number): T {
  const years = Object.keys(tables)
    .map(Number)
    .sort((a, b) => a - b)
  const chosen = years.filter(y => y <= year).at(-1) ?? years[0]
  return tables[chosen]
}

/**
 * Progressive INSS: each rate applies only to the slice of salary inside its bracket, and each
 * slice is rounded to the cent (payroll practice; e.g. R$ 3.000,00 → R$ 248,61).
 */
export function computeInss(gross: number, year: number): number {
  const { brackets } = tableFor(INSS_TABLES, year)
  let previous = 0
  let total = 0
  for (const { upTo, rate } of brackets) {
    if (gross <= previous) break
    total += Math.round((Math.min(gross, upTo) - previous) * rate)
    previous = upTo
  }
  return total
}

/**
 * Monthly IRRF: base = gross − max(INSS + dependents, simplified discount); progressive table;
 * then the Lei 15.270/2025 reduction, computed on the gross taxable income.
 */
export function computeIrrf(gross: number, inss: number, dependents: number, year: number): number {
  const table = tableFor(IRRF_TABLES, year)
  const legalDeductions = inss + dependents * table.dependentDeduction
  const base = Math.max(0, gross - Math.max(legalDeductions, table.simplifiedDiscount))

  const bracket =
    table.brackets.find(b => base <= b.upTo) ?? table.brackets[table.brackets.length - 1]
  const tax = Math.max(0, Math.round(base * bracket.rate - bracket.deduction))

  const { reduction } = table
  let reductionAmount = 0
  if (gross <= reduction.fullUpTo) reductionAmount = reduction.fullMax
  else if (gross <= reduction.partialUpTo) {
    reductionAmount = Math.max(0, Math.round(reduction.base - reduction.factor * gross))
  }

  return Math.max(0, tax - Math.min(reductionAmount, tax))
}

export type Payslip = {
  gross: number
  inss: number
  irrf: number
  deductions: number
  net: number
}

export type TaxSettings = { calculateTaxes: boolean; dependents: number }

/** Monthly net pay: gross − INSS − IRRF (when enabled) − the user's fixed deductions. */
export function computePayslip(
  gross: number,
  deductions: number,
  year: number,
  { calculateTaxes, dependents }: TaxSettings,
): Payslip {
  const inss = calculateTaxes ? computeInss(gross, year) : 0
  const irrf = calculateTaxes ? computeIrrf(gross, inss, dependents, year) : 0
  return { gross, inss, irrf, deductions, net: gross - inss - irrf - deductions }
}

export type ExtraIncomeEstimates = {
  /** 13º 1st installment (Nov): half of the gross, no withholding. */
  thirteenthFirst: number
  /** 13º 2nd installment (Dec): other half minus INSS and IRRF on the full 13º (taxed apart). */
  thirteenthSecond: number
  /** Net gain of the vacation month: net(gross × 4/3) − net(gross), i.e. the 1/3 after taxes. */
  vacationThird: number
}

export function estimateExtraIncomes(
  gross: number,
  year: number,
  settings: TaxSettings,
): ExtraIncomeEstimates {
  const firstHalf = Math.round(gross / 2)
  const thirteenthTaxes = settings.calculateTaxes
    ? (() => {
        const inss = computeInss(gross, year)
        return inss + computeIrrf(gross, inss, settings.dependents, year)
      })()
    : 0
  const regular = computePayslip(gross, 0, year, settings).net
  const withThird = computePayslip(Math.round((gross * 4) / 3), 0, year, settings).net

  return {
    thirteenthFirst: firstHalf,
    thirteenthSecond: gross - firstHalf - thirteenthTaxes,
    vacationThird: withThird - regular,
  }
}
