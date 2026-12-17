import type { PurchaseKind } from '@/db/schema'
import type { MemberShareInput } from '@/modules/purchases/domain/purchase-plan'
import type { CreatePurchaseInput } from '@/modules/purchases/http/dto/purchases.dto'
import type { InvoiceBalance } from '@/utils/invoice-credit'
import type { InvoicePeriod } from '@/utils/invoice-dates'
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

/** Owned purchase targeted by a delete; `subscriptionId` blocks it (RF-24). */
export type PurchaseDeleteTarget = { purchaseId: string; subscriptionId: string | null }
export type PurchaseMemberDeleteTarget = { id: string; subscriptionId: string | null }

/** Purchase with everything the edit form and the edit lock need. */
export type PurchaseForEdit = {
  purchaseId: string
  cardId: string
  card: { dueDay: number; closingOffsetDays: number }
  description: string
  category: string | null
  purchaseDate: string
  installmentsCount: number
  kind: PurchaseKind
  /**
   * Invoice the purchase is billed from. Usually the one of its date, but a subscription
   * charge caught up after its invoice closed is billed in a later one.
   */
  firstInvoice: { month: number; year: number }
  subscriptionId: string | null
  /** Current amount of the linked subscription (cents); null when it is inactive or deleted. */
  subscriptionAmount: number | null
  members: {
    purchaseMemberId: string
    memberId: string
    name: string
    amount: number
    installmentAmount: number
    startInstallment: number
    endInstallment: number
    anticipatedAt: Date | null
  }[]
  /** Every installment of every member split. */
  installments: {
    amount: number
    paidAt: Date | null
    anticipatedAt: Date | null
    month: number
    year: number
    /** Manual closing date of the installment's invoice, null when it follows the card rule. */
    invoiceClosedAt: string | null
  }[]
}

/** Changes of one purchase edit, applied atomically. */
export type PurchaseEditChanges = {
  purchaseId: string
  description: string
  category: string
  /** Present when money changes: the member split and installments are rebuilt. */
  rebuild?: {
    cardId: string
    dueDay: number
    purchaseDate: string
    installmentsCount: number
    firstInvoice: InvoicePeriod
    members: MemberShareInput[]
  }
  /** New amount of the linked subscription for its next charges (RF-13). */
  subscription?: { id: string; amount: number }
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
  findPurchaseMemberByIdAndOwner(pmId: string, userId: string): Promise<PurchaseDeleteTarget | null>
  deletePurchase(purchaseId: string): Promise<void>
  findPurchaseMemberByIdMemberAndOwner(
    pmId: string,
    memberId: string,
    userId: string,
  ): Promise<PurchaseMemberDeleteTarget | null>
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

  // edit
  findPurchaseForEdit(pmId: string, userId: string): Promise<PurchaseForEdit | null>
  findInvoiceBalance(cardId: string, period: InvoicePeriod): Promise<InvoiceBalance>
  applyPurchaseEdit(changes: PurchaseEditChanges): Promise<void>

  // revert anticipation
  findAnticipatedInstallments(pmId: string): Promise<AnticipatedInstallment[]>
  revertPurchaseMemberAnticipations(pmId: string): Promise<RevertAnticipationsResult>
}
