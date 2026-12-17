export class PurchaseNotFoundError extends Error {
  constructor() {
    super('Compra não encontrada!')
    this.name = 'PurchaseNotFoundError'
  }
}

/**
 * The charge sync resumes from the latest existing charge, so a deleted charge would be
 * generated again (RF-24): stopping a subscription means deactivating it instead.
 */
export class SubscriptionChargeDeleteBlockedError extends Error {
  constructor() {
    super(
      'Cobrança de assinatura não pode ser excluída - desative a assinatura em Configurações para parar de cobrar',
    )
    this.name = 'SubscriptionChargeDeleteBlockedError'
  }
}

export class InsufficientCardLimitError extends Error {
  constructor(available: number, required: number) {
    super(
      `Limite insuficiente. Disponível: R$${(available / 100).toFixed(2)}, necessário: R$${(required / 100).toFixed(2)}`,
    )
    this.name = 'InsufficientCardLimitError'
  }
}

/** Value, date, installments or members of a purchase whose installments are settled. */
export class PurchaseFinancialEditLockedError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PurchaseFinancialEditLockedError'
  }
}

export class PurchaseTargetInvoiceClosedError extends Error {
  constructor() {
    super('A nova data cai numa fatura já fechada ou paga - escolha uma data da fatura em aberto')
    this.name = 'PurchaseTargetInvoiceClosedError'
  }
}

/** The edit breaks a shape rule of the purchase kind (loan, subscription charge). */
export class InvalidPurchaseEditError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InvalidPurchaseEditError'
  }
}

export class PurchaseAlreadyAnticipatedError extends Error {
  constructor() {
    super('Esta compra já foi antecipada')
    this.name = 'PurchaseAlreadyAnticipatedError'
  }
}

export class PurchaseSharedBetweenMembersError extends Error {
  constructor() {
    super('Não é possível antecipar uma compra compartilhada entre membros')
    this.name = 'PurchaseSharedBetweenMembersError'
  }
}

export class NoUnpaidInstallmentsError extends Error {
  constructor() {
    super('Não há parcelas em aberto para antecipar')
    this.name = 'NoUnpaidInstallmentsError'
  }
}

export class InvalidAnticipateInstallmentError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InvalidAnticipateInstallmentError'
  }
}

export class InvalidPaidAmountError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InvalidPaidAmountError'
  }
}

export class CardDoesNotSupportAnticipationError extends Error {
  constructor() {
    super('Este cartão não permite antecipação de parcelas')
    this.name = 'CardDoesNotSupportAnticipationError'
  }
}

export class NoAnticipatedInstallmentsError extends Error {
  constructor() {
    super('Esta compra não possui parcelas antecipadas')
    this.name = 'NoAnticipatedInstallmentsError'
  }
}

export class AnticipationInvoiceClosedError extends Error {
  constructor() {
    super('A fatura que recebeu as parcelas antecipadas já fechou')
    this.name = 'AnticipationInvoiceClosedError'
  }
}

export class AnticipatedInstallmentPaidError extends Error {
  constructor() {
    super('Há parcelas antecipadas já pagas; não é possível desfazer')
    this.name = 'AnticipatedInstallmentPaidError'
  }
}
