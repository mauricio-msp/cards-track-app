import type { FastifyBaseLogger, FastifyReply } from 'fastify'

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

const BAD_REQUESTS = [PaymentExceedsInvoiceTotalError, InvalidPaymentDateError]

const CONFLICTS = [
  InvoiceNotOpenError,
  InvoiceNotManuallyClosedError,
  InvoiceReopenWindowExpiredError,
  InvoiceReopenBlockedError,
]

/** Maps invoice domain errors to HTTP; anything else is logged and returned as 500. */
export function handleInvoiceError(
  err: unknown,
  reply: FastifyReply,
  log: FastifyBaseLogger,
  fallbackMessage: string,
) {
  if (err instanceof CardNotFoundError || err instanceof InvoicePaymentNotFoundError) {
    return reply.status(404).send({ message: err.message })
  }
  if (err instanceof Error && BAD_REQUESTS.some(E => err instanceof E)) {
    return reply.status(400).send({ message: err.message })
  }
  const conflict = CONFLICTS.find(E => err instanceof E)
  if (conflict && err instanceof Error) {
    return reply.status(409).send({ message: err.message })
  }
  log.error(err)
  return reply.status(500).send({ message: fallbackMessage })
}
