export class FixedExpenseNotFoundError extends Error {
  constructor() {
    super('Despesa fixa não encontrada')
    this.name = 'FixedExpenseNotFoundError'
  }
}

export class FixedExpenseInstallmentNotFoundError extends Error {
  constructor() {
    super('Parcela não encontrada')
    this.name = 'FixedExpenseInstallmentNotFoundError'
  }
}

export class FixedExpenseMemberNotFoundError extends Error {
  constructor() {
    super('Membro não encontrado ou excluído')
    this.name = 'FixedExpenseMemberNotFoundError'
  }
}

export class FixedExpenseNotRecurringError extends Error {
  constructor() {
    super('Apenas despesas recorrentes podem ser encerradas')
    this.name = 'FixedExpenseNotRecurringError'
  }
}
