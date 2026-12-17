export type ShapeIssue = { path: (string | number)[]; message: string }

type MemberShape = {
  amount: number
  startInstallment?: number | null
  endInstallment?: number | null
}

/**
 * Shape a card-billed loan must have: one member, no per-member installment range and
 * a total that splits into equal fixed installments. Shared by creation and edition.
 */
export function loanShapeIssues(data: {
  members: MemberShape[]
  installmentsCount: number
}): ShapeIssue[] {
  if (data.members.length !== 1) {
    return [{ path: ['members'], message: 'Empréstimo deve ter exatamente um membro' }]
  }

  const issues: ShapeIssue[] = []
  const [member] = data.members
  if (member.startInstallment != null || member.endInstallment != null) {
    issues.push({
      path: ['members', 0],
      message: 'Empréstimo não aceita intervalo de parcelas por membro',
    })
  }
  // Loan installments are fixed: total must be exactly installment × count.
  if (member.amount % data.installmentsCount !== 0) {
    issues.push({
      path: ['members', 0, 'amount'],
      message: 'Valor total do empréstimo deve ser múltiplo da quantidade de prestações',
    })
  }
  return issues
}
