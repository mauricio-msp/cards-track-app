import {
  SubscriptionCardNotFoundError,
  SubscriptionNotFoundError,
} from '@/modules/subscriptions/domain/errors/subscriptions.errors'
import type { ISubscriptionsRepository } from '@/modules/subscriptions/domain/repositories/subscriptions.repository.interface'
import type { UpdateSubscriptionInput } from '@/modules/subscriptions/http/dto/subscriptions.dto'

export class UpdateSubscriptionUseCase {
  constructor(
    private readonly repo: ISubscriptionsRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(id: string, userId: string, data: UpdateSubscriptionInput): Promise<void> {
    const sub = await this.repo.findById(id, userId)
    if (!sub) throw new SubscriptionNotFoundError()

    if (data.cardId) {
      const card = await this.repo.findCardByOwner(data.cardId, userId)
      if (!card) throw new SubscriptionCardNotFoundError()
    }

    // Reactivation starts a new active stretch: charges resume from now on, never for
    // the inactive months (RF-9), and the subscription is no longer marked deleted.
    const reactivating = data.active === true && !sub.active
    await this.repo.update(
      id,
      reactivating ? { ...data, activeSince: this.now(), deletedAt: null } : data,
    )
  }
}
