export class IncomeMemberNotFoundError extends Error {
  constructor() {
    super('Membro não encontrado ou excluído')
    this.name = 'IncomeMemberNotFoundError'
  }
}

export class IncomeRecordNotFoundError extends Error {
  constructor(what: 'Salário' | 'Desconto' | 'Renda extra') {
    super(what === 'Renda extra' ? 'Renda extra não encontrada' : `${what} não encontrado`)
    this.name = 'IncomeRecordNotFoundError'
  }
}
