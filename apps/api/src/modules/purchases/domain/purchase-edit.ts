import type { PurchaseKind } from '@/db/schema'
import { loanShapeIssues, type ShapeIssue } from '@/modules/purchases/domain/loan-rules'
import type { MemberShareInput } from '@/modules/purchases/domain/purchase-plan'

export type PurchaseEditInput = {
  description: string
  category: string
  /** `YYYY-MM-DD` (an ISO timestamp is accepted; only the date part counts). */
  purchaseDate: string
  installmentsCount: number
  members: MemberShareInput[]
}

type CurrentPurchase = {
  purchaseDate: string
  installmentsCount: number
  members: {
    memberId: string
    installmentAmount: number
    startInstallment: number
    endInstallment: number
  }[]
}

export const datePart = (value: string) => value.split('T')[0]

/** Members' split as billed per installment, order-independent. */
function splitSignature(
  members: {
    memberId: string
    installmentAmount: number
    startInstallment: number
    endInstallment: number
  }[],
): string {
  return members
    .map(m => `${m.memberId}:${m.installmentAmount}:${m.startInstallment}-${m.endInstallment}`)
    .sort()
    .join('|')
}

/**
 * Whether the edit touches money: date, installments count or the members' split (who
 * pays, how much per installment, which installments). Anything else is text only.
 */
export function hasFinancialChange(current: CurrentPurchase, input: PurchaseEditInput): boolean {
  if (datePart(input.purchaseDate) !== current.purchaseDate) return true
  if (input.installmentsCount !== current.installmentsCount) return true

  const requested = input.members.map(m => ({
    memberId: m.id,
    installmentAmount: Math.round(m.amount / input.installmentsCount),
    startInstallment: m.startInstallment ?? 1,
    endInstallment: m.endInstallment ?? input.installmentsCount,
  }))
  return splitSignature(requested) !== splitSignature(current.members)
}

/**
 * Shape rules the purchase kind imposes on an edit: a loan keeps its loan shape and a
 * subscription charge stays a single-installment charge of the same member (RF-24: its
 * member can be neither removed nor swapped).
 */
export function editShapeIssues(
  purchase: {
    kind: PurchaseKind
    subscriptionId: string | null
    members: { memberId: string }[]
  },
  input: PurchaseEditInput,
): ShapeIssue[] {
  if (purchase.kind === 'loan') return loanShapeIssues(input)

  if (!purchase.subscriptionId) return []
  const issues: ShapeIssue[] = []
  if (input.installmentsCount > 1) {
    issues.push({
      path: ['installmentsCount'],
      message: 'Assinatura recorrente não pode ser parcelada',
    })
  }
  if (input.members.length !== 1) {
    issues.push({
      path: ['members'],
      message: 'Cobrança de assinatura deve ter exatamente um membro',
    })
  } else if (!purchase.members.some(m => m.memberId === input.members[0].id)) {
    issues.push({
      path: ['members'],
      message:
        'O membro de uma cobrança de assinatura não pode ser trocado - altere o membro na própria assinatura',
    })
  }
  return issues
}
