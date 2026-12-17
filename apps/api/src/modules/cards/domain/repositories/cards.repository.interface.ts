import type { PurchaseKind } from '@/db/schema'
import type {
  Card,
  CardSummary,
  CreateCardInput,
  UpdateCardInput,
} from '@/modules/cards/http/dto/cards.dto'

export type CardPurchaseMember = {
  id: string
  name: string
  relationship: string
  installmentAmount: number
  perInstallmentAmount: number
  totalOwed: number
}

export type CardPurchase = {
  purchaseMemberId: string
  groupId: string
  description: string
  purchaseDate: string
  category: string | null
  totalAmount: number
  installmentsCount: number
  kind: PurchaseKind
  elapsedInstallments: number
  remainingInstallments: number
  anticipatedAt: string | null
  anticipatedInstallmentsCount: number | null
  anticipateFromInstallment: number | null
  anticipatableInstallments: number
  /** Cents saved on installments anticipated with a discount (in this period's rows). */
  anticipationDiscount: number
  subscriptionId: string | null
  members: CardPurchaseMember[]
}

export type MemberPaymentSummary = {
  id: string
  name: string
  relationship: string
  totalOwed: number
  totalPaid: number
  remaining: number
  isLate: boolean | null
}

/** Raw data of one invoice needed to derive its status */
export type InvoiceSnapshot = {
  closedAt: string | null
  grossTotal: number
  /** What already settles the invoice: own payments + credit from earlier invoices */
  paymentsTotal: number
}

export interface ICardsRepository {
  findById(id: string, userId: string): Promise<Card | null>
  findAll(userId: string): Promise<CardSummary[]>
  create(userId: string, data: CreateCardInput): Promise<Card>
  update(id: string, data: UpdateCardInput): Promise<void>
  /** Archives the card (keeps history) and removes its subscriptions */
  softDelete(id: string): Promise<void>
  /** True when the card has installments in the given invoice period or any later one. */
  hasInstallmentsFromPeriod(cardId: string, month: number, year: number): Promise<boolean>
  findPurchases(
    cardId: string,
    card: Pick<Card, 'dueDay' | 'closingOffsetDays' | 'anticipationMode'>,
    targetMonth: number,
    targetYear: number,
  ): Promise<CardPurchase[]>
  /** Partial payments (cents) on the card invoices from the period onward */
  findPaymentsTotalFromPeriod(cardId: string, month: number, year: number): Promise<number>
  findInvoiceSnapshot(cardId: string, month: number, year: number): Promise<InvoiceSnapshot>
  findTotalAmountUsed(cardId: string, targetMonth: number, targetYear: number): Promise<number>
  findMonthTotalAmount(cardId: string, targetMonth: number, targetYear: number): Promise<number>
  findInvoicePaymentSummary(
    cardId: string,
    targetMonth: number,
    targetYear: number,
  ): Promise<MemberPaymentSummary[]>
  /** hasDiscount: some anticipated installment was paid with a discount (original_amount set). */
  findAnticipatedPurchaseMembers(cardId: string): Promise<{ id: string; hasDiscount: boolean }[]>
  getAnticipationAnchors(pmId: string): Promise<{ month: number; year: number; count: number }[]>
  revertAnticipationInInvoice(pmId: string, month: number, year: number): Promise<number>
  countAnticipatedInstallments(pmId: string): Promise<number>
  setPurchaseMemberAnticipation(pmId: string, anticipatedAt: Date | null): Promise<void>
  reapplyAnticipation(params: {
    pmId: string
    mode: 'gap' | 'tail'
    count: number
    anchorMonth: number
    anchorYear: number
    cardId: string
  }): Promise<number>
}
