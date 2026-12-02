import { z } from 'zod'

export const invoicePeriodQueryDto = z.object({
  month: z.coerce.number().int().min(0).max(11).optional(),
  year: z.coerce.number().int().optional(),
})

export const reopenInvoiceDto = z.object({
  month: z.number().int().min(0).max(11),
  year: z.number().int(),
})

const dateOnly = z.string().describe('YYYY-MM-DD')

const dateOnlyInput = z.iso.date('Data inválida (use AAAA-MM-DD)').describe('YYYY-MM-DD')

export const createInvoicePaymentDto = z.object({
  amount: z.number().int().positive().describe('Valor pago em centavos'),
  paidAt: dateOnlyInput,
})

export const updateInvoicePaymentDto = z
  .object({
    amount: z.number().int().positive().optional().describe('Valor pago em centavos'),
    paidAt: dateOnlyInput.optional(),
  })
  .refine(d => d.amount !== undefined || d.paidAt !== undefined, {
    message: 'Informe o valor ou a data do pagamento',
  })

export const invoicePaymentSchema = z.object({
  id: z.string(),
  amount: z.number(),
  paidAt: dateOnly,
})

export const invoiceSchema = z.object({
  month: z.number(),
  year: z.number(),
  status: z.enum(['open', 'closed', 'paid']),
  dueDate: dateOnly,
  closingDate: dateOnly,
  naturalClosingDate: dateOnly,
  closedManually: z.boolean(),
  grossTotal: z.number(),
  paymentsTotal: z.number(),
  netTotal: z.number(),
  creditIn: z.number().describe('Crédito recebido de faturas anteriores (centavos)'),
  creditOut: z.number().describe('Excedente levado como crédito para a fatura seguinte (centavos)'),
  payments: z.array(invoicePaymentSchema),
  canClose: z.boolean(),
  canReopen: z.boolean(),
  canAddPayment: z.boolean(),
  canEditPayments: z.boolean(),
})

export const closePreviewSchema = z.object({
  month: z.number(),
  year: z.number(),
  closingDate: dateOnly,
  naturalClosingDate: dateOnly,
  affectedPurchases: z.number(),
})

export const closeInvoiceResultSchema = z.object({
  month: z.number(),
  year: z.number(),
  closedAt: dateOnly,
  affectedPurchases: z.number(),
})

export const reopenInvoiceResultSchema = z.object({
  month: z.number(),
  year: z.number(),
  affectedPurchases: z.number(),
})

export type InvoicePeriodQuery = z.infer<typeof invoicePeriodQueryDto>
export type ReopenInvoiceInput = z.infer<typeof reopenInvoiceDto>
export type CreateInvoicePaymentInput = z.infer<typeof createInvoicePaymentDto>
export type UpdateInvoicePaymentInput = z.infer<typeof updateInvoicePaymentDto>
