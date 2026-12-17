import type { FastifyBaseLogger, FastifyReply } from 'fastify'
import { describe, expect, it, vi } from 'vitest'

import { CardNotFoundError } from '@/modules/cards/domain/errors/cards.errors'
import {
  InvalidPaymentDateError,
  InvoiceNotManuallyClosedError,
  InvoiceNotOpenError,
  InvoicePaymentNotFoundError,
  InvoiceReopenBlockedError,
  InvoiceReopenWindowExpiredError,
  PaymentExceedsInvoiceTotalError,
} from '@/modules/invoices/domain/errors/invoices.errors'
import { handleInvoiceError } from '@/modules/invoices/http/controllers/handle-invoice-error'
import {
  createInvoicePaymentDto,
  updateInvoicePaymentDto,
} from '@/modules/invoices/http/dto/invoices.dto'

describe('createInvoicePaymentDto', () => {
  it('accepts a positive amount in cents and a calendar date', () => {
    expect(
      createInvoicePaymentDto.safeParse({ amount: 120000, paidAt: '2026-12-01' }).success,
    ).toBe(true)
  })

  it.each([0, -100, 10.5])('rejects amount %s', amount => {
    expect(createInvoicePaymentDto.safeParse({ amount, paidAt: '2026-12-01' }).success).toBe(false)
  })

  it.each(['2026-02-31', '01/12/2026', '2026-12-01T10:00:00Z'])('rejects paidAt %s', paidAt => {
    expect(createInvoicePaymentDto.safeParse({ amount: 100, paidAt }).success).toBe(false)
  })
})

describe('updateInvoicePaymentDto', () => {
  it('requires the amount or the date', () => {
    expect(updateInvoicePaymentDto.safeParse({}).success).toBe(false)
    expect(updateInvoicePaymentDto.safeParse({ amount: 100 }).success).toBe(true)
    expect(updateInvoicePaymentDto.safeParse({ paidAt: '2026-12-01' }).success).toBe(true)
  })

  it('rejects a non-positive amount', () => {
    expect(updateInvoicePaymentDto.safeParse({ amount: 0 }).success).toBe(false)
  })
})

describe('handleInvoiceError', () => {
  const makeReply = () => {
    const reply = { status: vi.fn(), send: vi.fn() }
    reply.status.mockReturnValue(reply)
    return reply
  }
  const log = { error: vi.fn() } as unknown as FastifyBaseLogger

  it.each([
    [new CardNotFoundError(), 404],
    [new InvoicePaymentNotFoundError(), 404],
    [new PaymentExceedsInvoiceTotalError(1000), 400],
    [new InvalidPaymentDateError(), 400],
    [new InvoiceNotOpenError(), 409],
    [new InvoiceNotManuallyClosedError(), 409],
    [new InvoiceReopenWindowExpiredError(), 409],
    [new InvoiceReopenBlockedError(), 409],
  ])('maps %s to HTTP %i with its message', (err, status) => {
    const reply = makeReply()
    handleInvoiceError(err, reply as unknown as FastifyReply, log, 'fallback')
    expect(reply.status).toHaveBeenCalledWith(status)
    expect(reply.send).toHaveBeenCalledWith({ message: err.message })
  })

  it('logs unexpected errors and answers 500 with the fallback message', () => {
    const reply = makeReply()
    const boom = new Error('db down')
    handleInvoiceError(
      boom,
      reply as unknown as FastifyReply,
      log,
      'Falha ao registrar o pagamento',
    )
    expect(log.error).toHaveBeenCalledWith(boom)
    expect(reply.status).toHaveBeenCalledWith(500)
    expect(reply.send).toHaveBeenCalledWith({ message: 'Falha ao registrar o pagamento' })
  })
})
