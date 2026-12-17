import { InsufficientCardLimitError } from '@/modules/purchases/domain/errors/purchases.errors'
import type {
  IPurchasesRepository,
  PurchaseCard,
} from '@/modules/purchases/domain/repositories/purchases.repository.interface'
import { netLimitUsed } from '@/utils/net-limit-used'
import { resolveTargetPeriod } from '@/utils/resolve-target-period'

/**
 * Throws when charging `newTotal` would exceed the card limit. On an edit, `ownUnpaid`
 * is what the purchase itself already uses from the current period onward: it is
 * replaced, not added to.
 */
export async function assertWithinCardLimit(
  repo: Pick<IPurchasesRepository, 'getTotalUnpaid' | 'getPaymentsTotalFromPeriod'>,
  card: Pick<PurchaseCard, 'id' | 'limit' | 'dueDay'>,
  {
    newTotal,
    ownUnpaid = 0,
    today = new Date(),
  }: { newTotal: number; ownUnpaid?: number; today?: Date },
): Promise<void> {
  const { targetMonth, targetYear } = resolveTargetPeriod(card.dueDay, undefined, undefined, today)
  const [unpaid, paidInAdvance] = await Promise.all([
    repo.getTotalUnpaid(card.id, targetMonth, targetYear),
    repo.getPaymentsTotalFromPeriod(card.id, targetMonth, targetYear),
  ])
  const used = netLimitUsed(unpaid - ownUnpaid, paidInAdvance)

  if (used + newTotal > card.limit) {
    throw new InsufficientCardLimitError(card.limit - used, newTotal)
  }
}
