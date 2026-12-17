export class InvoiceNotOpenError extends Error {
  constructor() {
    super('A fatura não está aberta.')
    this.name = 'InvoiceNotOpenError'
  }
}

export class InvoiceNotManuallyClosedError extends Error {
  constructor() {
    super('Só é possível reabrir uma fatura fechada manualmente.')
    this.name = 'InvoiceNotManuallyClosedError'
  }
}

export class InvoiceReopenWindowExpiredError extends Error {
  constructor() {
    super('A data prevista de fechamento já passou; a fatura não pode mais ser reaberta.')
    this.name = 'InvoiceReopenWindowExpiredError'
  }
}

const brl = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export class PaymentExceedsInvoiceTotalError extends Error {
  constructor(available: number) {
    super(`O pagamento ultrapassa o total da fatura. Disponível: ${brl(available)}`)
    this.name = 'PaymentExceedsInvoiceTotalError'
  }
}

export class InvoicePaymentNotFoundError extends Error {
  constructor() {
    super('Pagamento não encontrado.')
    this.name = 'InvoicePaymentNotFoundError'
  }
}

export class InvoiceReopenBlockedError extends Error {
  constructor() {
    super('A fatura seguinte também foi fechada manualmente. Reabra-a primeiro.')
    this.name = 'InvoiceReopenBlockedError'
  }
}

export class InvalidPaymentDateError extends Error {
  constructor() {
    super('A data do pagamento não pode ser futura.')
    this.name = 'InvalidPaymentDateError'
  }
}
