import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CardNotFoundError } from '@/modules/cards/domain/errors/cards.errors'
import {
  InvalidPaymentDateError,
  InvoiceNotOpenError,
  InvoicePaymentNotFoundError,
  PaymentExceedsInvoiceTotalError,
} from '@/modules/invoices/domain/errors/invoices.errors'
import type { IInvoicesRepository } from '@/modules/invoices/domain/repositories/invoices.repository.interface'

import { CreateInvoicePaymentUseCase } from './create-invoice-payment/create-invoice-payment.use-case'
import { DeleteInvoicePaymentUseCase } from './delete-invoice-payment/delete-invoice-payment.use-case'
import { GetInvoiceUseCase } from './get-invoice/get-invoice.use-case'
import { UpdateInvoicePaymentUseCase } from './update-invoice-payment/update-invoice-payment.use-case'

// December/2026 is the open invoice on 01/12 (natural closing 03/12)
const card = { id: 'card-1', dueDay: 10, closingOffsetDays: 7 }
const DEC = { month: 11, year: 2026 }

const payment = (overrides = {}) => ({
  id: 'pay-1',
  amount: 120000,
  paidAt: '2026-11-30',
  ...DEC,
  ...overrides,
})

const makeRepo = (overrides: Partial<IInvoicesRepository> = {}): IInvoicesRepository => ({
  findCard: vi.fn().mockResolvedValue(card),
  findManualClosings: vi.fn().mockResolvedValue([]),
  findInvoice: vi.fn().mockResolvedValue(null),
  findGrossAndCredit: vi.fn().mockResolvedValue({ grossTotal: 420000, creditIn: 0 }),
  countPurchasesToMove: vi.fn().mockResolvedValue(0),
  closeInvoice: vi.fn(),
  reopenInvoice: vi.fn(),
  findPayments: vi.fn().mockResolvedValue([]),
  findPayment: vi.fn().mockResolvedValue(null),
  createPayment: vi.fn(async (params: { amount: number; paidAt: string }) => ({
    id: 'new',
    amount: params.amount,
    paidAt: params.paidAt,
  })),
  updatePayment: vi.fn(async (id: string, data: { amount: number; paidAt: string }) => ({
    id,
    ...data,
  })),
  deletePayment: vi.fn(),
  ...overrides,
})

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 1, 12)) // 01/12/2026
})

afterEach(() => {
  vi.useRealTimers()
})

describe('CreateInvoicePaymentUseCase', () => {
  it('registers a partial payment on the open invoice (PRD: 4.200 − 1.200)', async () => {
    const repo = makeRepo()
    const result = await new CreateInvoicePaymentUseCase(repo).execute('card-1', 'u', {
      amount: 120000,
      paidAt: '2026-12-01',
    })

    expect(repo.createPayment).toHaveBeenCalledWith({
      cardId: 'card-1',
      dueDay: 10,
      period: DEC,
      amount: 120000,
      paidAt: '2026-12-01',
    })
    expect(result).toEqual({ id: 'new', amount: 120000, paidAt: '2026-12-01' })
  })

  it('throws CardNotFoundError for another user’s card', async () => {
    const repo = makeRepo({ findCard: vi.fn().mockResolvedValue(null) })
    await expect(
      new CreateInvoicePaymentUseCase(repo).execute('card-1', 'u', {
        amount: 100,
        paidAt: '2026-12-01',
      }),
    ).rejects.toThrow(CardNotFoundError)
  })

  it('rejects a payment dated in the future', async () => {
    const repo = makeRepo()
    await expect(
      new CreateInvoicePaymentUseCase(repo).execute('card-1', 'u', {
        amount: 100,
        paidAt: '2026-12-02',
      }),
    ).rejects.toThrow(InvalidPaymentDateError)
    expect(repo.createPayment).not.toHaveBeenCalled()
  })

  it('rejects payments that would exceed the invoice gross total', async () => {
    const repo = makeRepo({
      findPayments: vi.fn().mockResolvedValue([payment({ amount: 400000 })]),
    })
    await expect(
      new CreateInvoicePaymentUseCase(repo).execute('card-1', 'u', {
        amount: 20001,
        paidAt: '2026-12-01',
      }),
    ).rejects.toThrow(PaymentExceedsInvoiceTotalError)
    expect(repo.createPayment).not.toHaveBeenCalled()
  })

  it('accepts payments that settle exactly the remaining total', async () => {
    const repo = makeRepo({
      findPayments: vi.fn().mockResolvedValue([payment({ amount: 400000 })]),
    })
    await new CreateInvoicePaymentUseCase(repo).execute('card-1', 'u', {
      amount: 20000,
      paidAt: '2026-12-01',
    })
    expect(repo.createPayment).toHaveBeenCalled()
  })

  it('targets the invoice after a manually closed one', async () => {
    const repo = makeRepo({
      findManualClosings: vi.fn().mockResolvedValue([{ ...DEC, closedAt: '2026-11-28' }]),
    })
    await new CreateInvoicePaymentUseCase(repo).execute('card-1', 'u', {
      amount: 100,
      paidAt: '2026-12-01',
    })
    expect(repo.findGrossAndCredit).toHaveBeenCalledWith('card-1', { month: 0, year: 2027 })
    expect(repo.createPayment).toHaveBeenCalledWith(
      expect.objectContaining({ period: { month: 0, year: 2027 } }),
    )
  })
})

describe('UpdateInvoicePaymentUseCase', () => {
  it('throws InvoicePaymentNotFoundError when the payment is not on the card', async () => {
    const repo = makeRepo()
    await expect(
      new UpdateInvoicePaymentUseCase(repo).execute('card-1', 'u', 'pay-x', { amount: 100 }),
    ).rejects.toThrow(InvoicePaymentNotFoundError)
  })

  it('rejects editing a payment of an invoice that is no longer open', async () => {
    const repo = makeRepo({ findPayment: vi.fn().mockResolvedValue(payment({ month: 10 })) })
    await expect(
      new UpdateInvoicePaymentUseCase(repo).execute('card-1', 'u', 'pay-1', { amount: 100 }),
    ).rejects.toThrow(InvoiceNotOpenError)
  })

  it('validates the total excluding the payment being edited', async () => {
    const current = payment({ amount: 120000 })
    const repo = makeRepo({
      findPayment: vi.fn().mockResolvedValue(current),
      findPayments: vi.fn().mockResolvedValue([current, payment({ id: 'pay-2', amount: 100000 })]),
    })
    // 420.000 − 100.000 (other) = 320.000 available for this payment
    await new UpdateInvoicePaymentUseCase(repo).execute('card-1', 'u', 'pay-1', { amount: 320000 })
    expect(repo.updatePayment).toHaveBeenCalledWith('pay-1', {
      amount: 320000,
      paidAt: '2026-11-30',
    })

    await expect(
      new UpdateInvoicePaymentUseCase(repo).execute('card-1', 'u', 'pay-1', { amount: 320001 }),
    ).rejects.toThrow(PaymentExceedsInvoiceTotalError)
  })

  it('rejects moving the payment date to the future', async () => {
    const repo = makeRepo({ findPayment: vi.fn().mockResolvedValue(payment()) })
    await expect(
      new UpdateInvoicePaymentUseCase(repo).execute('card-1', 'u', 'pay-1', {
        paidAt: '2026-12-05',
      }),
    ).rejects.toThrow(InvalidPaymentDateError)
  })
})

describe('DeleteInvoicePaymentUseCase', () => {
  it('deletes a payment of the open invoice', async () => {
    const repo = makeRepo({ findPayment: vi.fn().mockResolvedValue(payment()) })
    await new DeleteInvoicePaymentUseCase(repo).execute('card-1', 'u', 'pay-1')
    expect(repo.findPayment).toHaveBeenCalledWith('card-1', 'pay-1')
    expect(repo.deletePayment).toHaveBeenCalledWith('pay-1')
  })

  it('rejects deleting a payment of a closed invoice', async () => {
    const repo = makeRepo({
      findManualClosings: vi.fn().mockResolvedValue([{ ...DEC, closedAt: '2026-11-28' }]),
      findPayment: vi.fn().mockResolvedValue(payment()),
    })
    await expect(
      new DeleteInvoicePaymentUseCase(repo).execute('card-1', 'u', 'pay-1'),
    ).rejects.toThrow(InvoiceNotOpenError)
    expect(repo.deletePayment).not.toHaveBeenCalled()
  })

  it('throws InvoicePaymentNotFoundError for an unknown payment', async () => {
    const repo = makeRepo()
    await expect(
      new DeleteInvoicePaymentUseCase(repo).execute('card-1', 'u', 'pay-x'),
    ).rejects.toThrow(InvoicePaymentNotFoundError)
  })
})

describe('GetInvoiceUseCase with partial payments', () => {
  it('returns payments, their total and the net total', async () => {
    const repo = makeRepo({ findPayments: vi.fn().mockResolvedValue([payment()]) })
    const invoice = await new GetInvoiceUseCase(repo).execute('card-1', 'u')

    expect(invoice).toMatchObject({
      status: 'open',
      grossTotal: 420000,
      paymentsTotal: 120000,
      netTotal: 300000,
      payments: [{ id: 'pay-1', amount: 120000, paidAt: '2026-11-30' }],
    })
  })

  it('never reports a negative net total when the gross total drops below the payments', async () => {
    // paid 4.000, then a manual closing moved purchases out: gross is now 3.200
    const repo = makeRepo({
      findGrossAndCredit: vi.fn().mockResolvedValue({ grossTotal: 320000, creditIn: 0 }),
      findPayments: vi.fn().mockResolvedValue([payment({ amount: 400000 })]),
    })
    const invoice = await new GetInvoiceUseCase(repo).execute('card-1', 'u')

    expect(invoice).toMatchObject({ status: 'paid', netTotal: 0, canAddPayment: false })
  })

  it('does not offer new payments once the open invoice is settled', async () => {
    const repo = makeRepo({
      findPayments: vi.fn().mockResolvedValue([payment({ amount: 420000 })]),
    })
    const invoice = await new GetInvoiceUseCase(repo).execute('card-1', 'u')

    expect(invoice.canAddPayment).toBe(false)
  })

  it('is paid when payments settle the whole invoice', async () => {
    const repo = makeRepo({
      findPayments: vi.fn().mockResolvedValue([payment({ amount: 420000 })]),
    })
    const invoice = await new GetInvoiceUseCase(repo).execute('card-1', 'u')

    // settled: no new payments, but existing ones can still be fixed while it is open
    expect(invoice).toMatchObject({
      status: 'paid',
      netTotal: 0,
      canAddPayment: false,
      canEditPayments: true,
    })
  })
})

describe('credit carried from earlier invoices (QA BUG-02)', () => {
  it('reports the excess as credit going to the next invoice', async () => {
    // December: paid 1.500, then the manual closing moved 3.000 out → gross 1.200
    const repo = makeRepo({
      findGrossAndCredit: vi.fn().mockResolvedValue({ grossTotal: 120000, creditIn: 0 }),
      findPayments: vi.fn().mockResolvedValue([payment({ amount: 150000 })]),
    })
    const invoice = await new GetInvoiceUseCase(repo).execute('card-1', 'u')

    expect(invoice).toMatchObject({
      status: 'paid',
      paymentsTotal: 150000,
      netTotal: 0,
      creditIn: 0,
      creditOut: 30000,
      canAddPayment: false,
    })
  })

  it('discounts the credit received from what is left to pay', async () => {
    // January: 3.000 moved in, 300 of credit from December
    const repo = makeRepo({
      findGrossAndCredit: vi.fn().mockResolvedValue({ grossTotal: 300000, creditIn: 30000 }),
    })
    const invoice = await new GetInvoiceUseCase(repo).execute('card-1', 'u')

    expect(invoice).toMatchObject({
      status: 'open',
      grossTotal: 300000,
      paymentsTotal: 0,
      creditIn: 30000,
      creditOut: 0,
      netTotal: 270000,
      canAddPayment: true,
    })
  })

  it('treats an invoice fully covered by credit as paid', async () => {
    const repo = makeRepo({
      findGrossAndCredit: vi.fn().mockResolvedValue({ grossTotal: 20000, creditIn: 30000 }),
    })
    const invoice = await new GetInvoiceUseCase(repo).execute('card-1', 'u')

    expect(invoice).toMatchObject({ status: 'paid', netTotal: 0, creditOut: 10000 })
  })

  it('limits new payments to what is left after the credit', async () => {
    const repo = makeRepo({
      findGrossAndCredit: vi.fn().mockResolvedValue({ grossTotal: 300000, creditIn: 30000 }),
    })
    await expect(
      new CreateInvoicePaymentUseCase(repo).execute('card-1', 'u', {
        amount: 270001,
        paidAt: '2026-12-01',
      }),
    ).rejects.toThrow(PaymentExceedsInvoiceTotalError)

    await new CreateInvoicePaymentUseCase(repo).execute('card-1', 'u', {
      amount: 270000,
      paidAt: '2026-12-01',
    })
    expect(repo.createPayment).toHaveBeenCalled()
  })

  it('applies the credit when editing a payment too', async () => {
    const current = payment({ amount: 100000 })
    const repo = makeRepo({
      findGrossAndCredit: vi.fn().mockResolvedValue({ grossTotal: 300000, creditIn: 30000 }),
      findPayment: vi.fn().mockResolvedValue(current),
      findPayments: vi.fn().mockResolvedValue([current]),
    })
    await expect(
      new UpdateInvoicePaymentUseCase(repo).execute('card-1', 'u', 'pay-1', { amount: 270001 }),
    ).rejects.toThrow(PaymentExceedsInvoiceTotalError)
  })
})
