import type { PurchaseKind } from '@/db/schema'
import type { CreatePurchaseInput } from '@/modules/purchases/http/dto/purchases.dto'
import type { ManualClosing } from '@/utils/resolve-invoice-competence'

export type PurchaseCard = {
  id: string
  limit: number
  dueDay: number
  closingOffsetDays: number
}

export type PurchaseMemberWithCard = {
  id: string
  purchaseId: string
  cardId: string
  memberId: string
  installmentsCount: number
  installmentAmount: number
  anticipatedAt: Date | null
  card: { dueDay: number; closingOffsetDays: number; anticipationMode: 'none' | 'gap' | 'tail' }
}

export type FutureInstallment = {
  id: string
  number: number
  amount: number
}

export type PaidInstallmentAmount = {
  id: string
  amount: number
}

export type RevertAnticipationsResult = {
  count: number
  /** Full value sent back to the original invoices (cents). */
  restoredAmount: number
}

export type AnticipatedInstallment = {
  id: string
  amount: number
  /** Full value before a discounted anticipation; null when not discounted. */
  originalAmount: number | null
  paidAt: Date | null
  invoiceMonth: number
  invoiceYear: number
}

export type PurchaseCreateResult = {
  purchaseId: string
  cardId: string
  description: string
  category: string | null
  purchaseDate: string
  installmentsCount: number
  kind: PurchaseKind
  members: {
    purchaseMemberId: string
    memberId: string
    amount: number
    installmentAmount: number
    startInstallment: number
    endInstallment: number | null
  }[]
}

export interface IPurchasesRepository {
  // validation
  findCardByOwner(cardId: string, userId: string): Promise<PurchaseCard | null>
  findActiveMembers(memberIds: string[]): Promise<{ id: string }[]>
  /** Manually closed invoices of the card — input for `resolveInvoiceCompetence`. */
  findManualClosings(cardId: string): Promise<ManualClosing[]>
  getTotalUnpaid(cardId: string, targetMonth: number, targetYear: number): Promise<number>
  /** Partial payments (cents) on the card invoices from the period onward */
  getPaymentsTotalFromPeriod(cardId: string, month: number, year: number): Promise<number>

  // create
  createPurchase(
    data: CreatePurchaseInput,
    card: PurchaseCard,
    invoiceMonth: number,
    invoiceYear: number,
    purchaseDateResetHours: Date,
    userId: string,
  ): Promise<PurchaseCreateResult>

  // delete
  findPurchaseMemberByIdAndOwner(
    pmId: string,
    userId: string,
  ): Promise<{ purchaseId: string } | null>
  deletePurchase(purchaseId: string): Promise<void>
  findPurchaseMemberByIdMemberAndOwner(
    pmId: string,
    memberId: string,
    userId: string,
  ): Promise<{ id: string } | null>
  deletePurchaseMember(pmId: string): Promise<void>

  // anticipate
  findPurchaseMemberWithCard(pmId: string, userId: string): Promise<PurchaseMemberWithCard | null>
  countPurchaseMembers(purchaseId: string): Promise<number>
  findUnpaidFutureInstallments(
    pmId: string,
    currentMonth: number,
    currentYear: number,
  ): Promise<FutureInstallment[]>
  relocateInstallmentsToCurrentInvoice(params: {
    purchaseMemberId: string
    installmentIds: string[]
    cardId: string
    /** Current open invoice (already resolved by the caller, honoring manual closings) */
    invoiceMonth: number
    invoiceYear: number
    /** Card due day, used when the target invoice row must be created */
    dueDay: number
    /** Discounted amounts per installment; when set, the full value is kept in original_amount. */
    paidAmounts?: PaidInstallmentAmount[]
  }): Promise<void>
  markPurchaseMemberAnticipated(pmId: string): Promise<void>

  // revert anticipation
  findAnticipatedInstallments(pmId: string): Promise<AnticipatedInstallment[]>
  revertPurchaseMemberAnticipations(pmId: string): Promise<RevertAnticipationsResult>
}
