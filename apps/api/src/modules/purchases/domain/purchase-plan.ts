import { addMonths, type InvoicePeriod } from '@/utils/invoice-dates'

export type MemberShareInput = {
  id: string
  name: string
  /** Total of the purchase for this member (cents), across all installments. */
  amount: number
  startInstallment?: number
  endInstallment?: number | null
}

export type PlannedInstallment = InvoicePeriod & { number: number; amount: number }

export type PlannedMemberShare = {
  memberId: string
  /** What the member owes across their active installment range (cents). */
  amount: number
  installmentAmount: number
  startInstallment: number
  endInstallment: number
  installments: PlannedInstallment[]
}

export class InvalidInstallmentRangeError extends Error {
  constructor(memberName: string) {
    super(`Intervalo de parcelas inválido para o membro ${memberName}`)
    this.name = 'InvalidInstallmentRangeError'
  }
}

/**
 * Split of a purchase among its members: per-installment value and one installment per
 * month of each member's active range, starting at the first invoice.
 */
export function planMemberShares(params: {
  firstInvoice: InvoicePeriod
  installmentsCount: number
  members: MemberShareInput[]
}): PlannedMemberShare[] {
  const { firstInvoice, installmentsCount, members } = params

  return members.map(member => {
    const start = member.startInstallment ?? 1
    const end = member.endInstallment ?? installmentsCount
    if (start < 1 || end < start || end > installmentsCount) {
      throw new InvalidInstallmentRangeError(member.name)
    }

    const installmentAmount = Math.round(member.amount / installmentsCount)
    const installments: PlannedInstallment[] = []
    for (let number = start; number <= end; number++) {
      installments.push({
        ...addMonths(firstInvoice, number - 1),
        number,
        amount: installmentAmount,
      })
    }

    return {
      memberId: member.id,
      amount: installmentAmount * installments.length,
      installmentAmount,
      startInstallment: start,
      endInstallment: end,
      installments,
    }
  })
}

export type PurchaseGroup = {
  members: MemberShareInput[]
  /** Subscription to create and link to this purchase, or null for a regular purchase. */
  subscription: { memberId: string; amount: number } | null
}

/**
 * Purchases to create from one registration. A recurring registration becomes one
 * purchase per member, each linked to that member's own subscription - the same shape
 * the charge sync generates every month, so no member is charged twice.
 */
export function groupPurchaseByRecurrence(params: {
  members: MemberShareInput[]
  installmentsCount: number
  recurring: boolean
}): PurchaseGroup[] {
  const { members, installmentsCount, recurring } = params
  if (!recurring) return [{ members, subscription: null }]

  return members.map(member => ({
    members: [member],
    subscription: { memberId: member.id, amount: Math.round(member.amount / installmentsCount) },
  }))
}
