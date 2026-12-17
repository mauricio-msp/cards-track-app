import { addMonths, type InvoicePeriod, toDateOnly } from '@/utils/invoice-dates'
import { type ManualClosing, resolveInvoiceCompetence } from '@/utils/resolve-invoice-competence'

/** Billing period of a subscription charge, `YYYY-MM` (1-based month). */
export type BillingPeriod = string

export type SubscriptionToPlan = {
  billingDay: number
  /** Start of the current active stretch: creation or last reactivation. */
  activeSince: Date
  /** Most recent period already charged, or null when never charged. */
  lastChargedPeriod: BillingPeriod | null
  card: { dueDay: number; closingOffsetDays: number }
}

export type PlannedCharge = {
  period: BillingPeriod
  /** `YYYY-MM-DD`, the purchase date of the charge. */
  chargeDate: string
  invoiceMonth: number
  invoiceYear: number
}

export function toBillingPeriod({ month, year }: InvoicePeriod): BillingPeriod {
  return `${year}-${String(month + 1).padStart(2, '0')}`
}

const BILLING_PERIOD_RE = /^(\d{4})-(0[1-9]|1[0-2])$/

/** Billing period of the calendar month a date falls in. */
export function billingPeriodOf(date: Date): BillingPeriod {
  return toBillingPeriod({ month: date.getMonth(), year: date.getFullYear() })
}

function parseBillingPeriod(period: BillingPeriod): InvoicePeriod {
  const match = BILLING_PERIOD_RE.exec(period)
  if (!match) throw new Error(`Invalid billing period "${period}", expected YYYY-MM`)
  return { month: Number(match[2]) - 1, year: Number(match[1]) }
}

const indexOf = ({ month, year }: InvoicePeriod) => year * 12 + month

/** Charge date of the period: the billing day, clamped to the month's last day. */
export function chargeDate(period: InvoicePeriod, billingDay: number): string {
  return toDateOnly(chargeDay(period, billingDay))
}

function chargeDay({ month, year }: InvoicePeriod, billingDay: number): Date {
  const lastDay = new Date(year, month + 1, 0).getDate()
  return new Date(year, month, Math.min(billingDay, lastDay))
}

/**
 * Periods still missing a charge, oldest first: from the month after the last charge
 * (or the activation month) up to the current month. A period counts only when its
 * charge date falls between the activation day and today, both inclusive - nothing is
 * charged before activation nor ahead of the billing day.
 */
export function pendingChargePeriods(
  sub: Pick<SubscriptionToPlan, 'billingDay' | 'activeSince' | 'lastChargedPeriod'>,
  today: Date,
): InvoicePeriod[] {
  const activeFrom = toDateOnly(sub.activeSince)
  const todayStr = toDateOnly(today)

  const activationPeriod = {
    month: sub.activeSince.getMonth(),
    year: sub.activeSince.getFullYear(),
  }
  const afterLastCharge = sub.lastChargedPeriod
    ? addMonths(parseBillingPeriod(sub.lastChargedPeriod), 1)
    : activationPeriod
  const start =
    indexOf(afterLastCharge) > indexOf(activationPeriod) ? afterLastCharge : activationPeriod
  const current = { month: today.getMonth(), year: today.getFullYear() }

  const pending: InvoicePeriod[] = []
  for (let period = start; indexOf(period) <= indexOf(current); period = addMonths(period, 1)) {
    const date = chargeDate(period, sub.billingDay)
    if (date >= activeFrom && date <= todayStr) pending.push(period)
  }
  return pending
}

/**
 * Pending charges with their date and the invoice each one is billed in: the invoice of
 * the charge date (RF-8) or, when that one already closed or was paid - a catch-up of a
 * past month - the first invoice still open today. Closed invoices never change.
 */
export function planSubscriptionCharges(
  sub: SubscriptionToPlan,
  today: Date,
  manualClosings: ManualClosing[],
): PlannedCharge[] {
  const open = resolveInvoiceCompetence(today, sub.card, manualClosings)
  const firstOpen = { month: open.invoiceMonth, year: open.invoiceYear }

  return pendingChargePeriods(sub, today).map(period => {
    const day = chargeDay(period, sub.billingDay)
    const competence = resolveInvoiceCompetence(day, sub.card, manualClosings)
    const ofDate = { month: competence.invoiceMonth, year: competence.invoiceYear }
    const invoice = indexOf(ofDate) < indexOf(firstOpen) ? firstOpen : ofDate
    return {
      period: toBillingPeriod(period),
      chargeDate: toDateOnly(day),
      invoiceMonth: invoice.month,
      invoiceYear: invoice.year,
    }
  })
}
