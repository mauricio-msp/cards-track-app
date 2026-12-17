import type { InvoiceStatus } from '@/features/credit-card/api/get-invoice'

export type { InvoiceStatus }

type ClosingInfoInput = {
  status: InvoiceStatus
  /** Effective closing date (manual or regular), `YYYY-MM-DD` */
  closingDate: string
  closedManually: boolean
}

const DAY_MS = 24 * 60 * 60 * 1000

function parseDateOnly(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

/** `YYYY-MM-DD` → `DD/MM` */
export const formatDayMonth = (value: string) => dayMonth(parseDateOnly(value))

const dayMonth = (date: Date) =>
  `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}`

/** "Fecha em X dias (DD/MM)" for an open invoice; "Fechou em DD/MM" otherwise (RF-21). */
export function formatClosingInfo(invoice: ClosingInfoInput, today: Date): string {
  const closing = parseDateOnly(invoice.closingDate)

  if (invoice.status === 'open') {
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
    const days = Math.round((closing.getTime() - start.getTime()) / DAY_MS)
    if (days <= 0) return 'Fecha hoje'
    if (days === 1) return `Fecha amanhã (${dayMonth(closing)})`
    return `Fecha em ${days} dias (${dayMonth(closing)})`
  }

  return `Fechou em ${dayMonth(closing)}${invoice.closedManually ? ' · manual' : ''}`
}

/** Invoice after `period` (month 0-11). */
export function nextPeriod({ month, year }: { month: number; year: number }) {
  return month === 11 ? { month: 0, year: year + 1 } : { month: month + 1, year }
}
