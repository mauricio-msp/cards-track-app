import type { BillingPeriod, PlannedCharge } from '@/modules/subscriptions/domain/charge-plan'
import type {
  CreateSubscriptionInput,
  UpdateSubscriptionInput,
} from '@/modules/subscriptions/http/dto/subscriptions.dto'
import type { ManualClosing } from '@/utils/resolve-invoice-competence'

export type Subscription = {
  id: string
  name: string
  amount: number
  billingDay: number
  cardId: string
  memberId: string
  active: boolean
  createdAt: string
}

export type SubscriptionRow = {
  id: string
  name: string
  amount: number
  billingDay: number
  active: boolean
  cardId: string
  cardName: string
  memberId: string
  memberName: string
  createdAt: string
}

/** Active subscription with everything needed to plan and insert its pending charges. */
export type SubscriptionForSync = {
  id: string
  userId: string
  cardId: string
  memberId: string
  name: string
  amount: number
  billingDay: number
  activeSince: Date
  lastChargedPeriod: BillingPeriod | null
  card: { dueDay: number; closingOffsetDays: number }
}

export type SubscriptionUpdate = UpdateSubscriptionInput & {
  activeSince?: Date
  deletedAt?: Date | null
}

export interface ISubscriptionsRepository {
  findCardByOwner(cardId: string, userId: string): Promise<{ id: string } | null>
  findActiveMemberById(memberId: string): Promise<{ id: string } | null>
  findById(id: string, userId: string): Promise<{ id: string; active: boolean } | null>
  findAll(userId: string): Promise<SubscriptionRow[]>
  create(data: CreateSubscriptionInput & { userId: string }): Promise<Subscription>
  update(id: string, data: SubscriptionUpdate): Promise<void>
  deactivate(id: string): Promise<void>

  // charge sync
  /** Active subscriptions on live cards and members; all users when `userId` is omitted. */
  findActiveForSync(userId?: string): Promise<SubscriptionForSync[]>
  findManualClosingsByCards(cardIds: string[]): Promise<Map<string, ManualClosing[]>>
  /**
   * Inserts the charge (purchase + member split + installment) in one transaction.
   * Returns false when the period was already charged (unique index conflict).
   */
  insertCharge(sub: SubscriptionForSync, charge: PlannedCharge): Promise<boolean>
}
