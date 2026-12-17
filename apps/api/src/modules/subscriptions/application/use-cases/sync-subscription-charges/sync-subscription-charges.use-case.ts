import {
  type PlannedCharge,
  planSubscriptionCharges,
} from '@/modules/subscriptions/domain/charge-plan'
import type { ISubscriptionsRepository } from '@/modules/subscriptions/domain/repositories/subscriptions.repository.interface'

export type SyncFailure = {
  subscriptionId: string
  /** Period that failed, or null when planning the subscription failed. */
  period: string | null
  error: unknown
}

export type SyncResult = {
  created: number
  failed: number
  failures: SyncFailure[]
}

/**
 * Creates every pending subscription charge (RF-1 to RF-11). Safe to run concurrently
 * and repeatedly: the repository skips periods already charged.
 */
export class SyncSubscriptionChargesUseCase {
  constructor(
    private readonly repo: ISubscriptionsRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute({ userId }: { userId?: string } = {}): Promise<SyncResult> {
    const today = this.now()
    const subs = await this.repo.findActiveForSync(userId)
    const result: SyncResult = { created: 0, failed: 0, failures: [] }
    if (subs.length === 0) return result

    const closingsByCard = await this.repo.findManualClosingsByCards([
      ...new Set(subs.map(s => s.cardId)),
    ])

    for (const sub of subs) {
      let charges: PlannedCharge[]
      try {
        charges = planSubscriptionCharges(sub, today, closingsByCard.get(sub.cardId) ?? [])
      } catch (error) {
        result.failed++
        result.failures.push({ subscriptionId: sub.id, period: null, error })
        continue
      }

      for (const charge of charges) {
        try {
          if (await this.repo.insertCharge(sub, charge)) result.created++
        } catch (error) {
          result.failed++
          result.failures.push({ subscriptionId: sub.id, period: charge.period, error })
          // Stop this subscription: charging a later period would move the "last charged"
          // marker past the failed one, and it would never be retried.
          break
        }
      }
    }

    return result
  }
}
