import { z } from 'zod'

import { formatPrice, formatValueToCents } from '@/lib/utils'

export type InvoicePaymentFormValues = {
  /** BRL mask, e.g. "1.200,00" */
  amount: string
  paidAt: Date
}

/** Local Date → `YYYY-MM-DD` (no timezone shift) */
export const toDateOnly = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

/** `YYYY-MM-DD` → local Date (no timezone shift) */
export function fromDateOnly(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export const centsToBRLMask = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/**
 * Same rules the API enforces (RF-9, RF-12), checked before submitting: value above
 * zero and up to what is still open on the invoice; date not in the future.
 */
export function buildInvoicePaymentSchema(maxCents: number, today: Date) {
  return z.object({
    amount: z
      .string()
      .min(1, 'Informe o valor')
      .superRefine((value, ctx) => {
        const cents = formatValueToCents(value)
        if (!cents || cents <= 0) {
          ctx.addIssue({ code: 'custom', message: 'Informe um valor maior que zero' })
        } else if (cents > maxCents) {
          ctx.addIssue({
            code: 'custom',
            message: `Valor acima do restante da fatura (${formatPrice(maxCents / 100)})`,
          })
        }
      }),
    paidAt: z
      .date({ message: 'Informe a data' })
      .refine(date => toDateOnly(date) <= toDateOnly(today), 'A data não pode ser futura'),
  })
}

export function toInvoicePaymentPayload(values: InvoicePaymentFormValues) {
  return { amount: formatValueToCents(values.amount) ?? 0, paidAt: toDateOnly(values.paidAt) }
}
