import { formatValueToCents } from '@/lib/utils'

export type PurchaseKind = 'purchase' | 'loan'

export type PurchaseFormMember = {
  id: string
  name: string
  /** Per-installment value as typed (BRL mask, e.g. "572,43"). */
  amount: string
  startInstallment: number
  endInstallment?: number
}

export type BuildPurchasePayloadInput = {
  cardId: string
  description: string
  category: string
  /** For loans, the first installment's charge date. */
  purchaseDate: Date
  installmentsCount: number
  members: PurchaseFormMember[]
  kind: PurchaseKind
  isRecurring: boolean
  billingDay?: number
}

export type PurchasePayloadMember = {
  id: string
  name: string
  /** Total in cents across the member's installments. */
  amount: number
  startInstallment?: number
  endInstallment?: number
}

export type PurchasePayload = {
  cardId: string
  description: string
  category: string
  purchaseDate: Date
  installmentsCount: number
  members: PurchasePayloadMember[]
  kind: PurchaseKind
  isRecurring: boolean
  billingDay?: number
}

/**
 * Maps the create-purchase form values to the API payload. The form collects the
 * per-installment value; the API expects each member's total (value × installments).
 * Loans are fixed installments for a single member: no per-member range, never recurring.
 */
export function buildPurchasePayload(input: BuildPurchasePayloadInput): PurchasePayload {
  const { installmentsCount, kind } = input
  const isLoan = kind === 'loan'

  return {
    cardId: input.cardId,
    description: input.description,
    category: input.category,
    purchaseDate: new Date(input.purchaseDate),
    installmentsCount,
    kind,
    isRecurring: isLoan ? false : input.isRecurring,
    billingDay: !isLoan && input.isRecurring ? input.billingDay : undefined,
    members: toPayloadMembers(input.members, installmentsCount, isLoan),
  }
}

/**
 * Form members → API members: the form collects the per-installment value, the API
 * expects each member's total (value × installments). Loans have no per-member range.
 */
export function toPayloadMembers(
  members: PurchaseFormMember[],
  installmentsCount: number,
  isLoan: boolean,
): PurchasePayloadMember[] {
  return members.map(member => {
    const amount = (formatValueToCents(member.amount) ?? 0) * installmentsCount
    if (isLoan) return { id: member.id, name: member.name, amount }
    return {
      id: member.id,
      name: member.name,
      amount,
      startInstallment: member.startInstallment,
      endInstallment: member.endInstallment || installmentsCount,
    }
  })
}
