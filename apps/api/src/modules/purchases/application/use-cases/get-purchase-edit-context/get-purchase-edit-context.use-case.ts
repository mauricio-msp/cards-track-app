import { resolveEditLock } from '@/modules/purchases/application/services/resolve-edit-lock'
import type { EditLock } from '@/modules/purchases/domain/edit-lock'
import { PurchaseNotFoundError } from '@/modules/purchases/domain/errors/purchases.errors'
import type {
  IPurchasesRepository,
  PurchaseForEdit,
} from '@/modules/purchases/domain/repositories/purchases.repository.interface'

export type PurchaseEditContext = Pick<
  PurchaseForEdit,
  | 'purchaseId'
  | 'cardId'
  | 'description'
  | 'category'
  | 'purchaseDate'
  | 'installmentsCount'
  | 'kind'
  | 'subscriptionId'
  | 'subscriptionAmount'
> & {
  members: {
    memberId: string
    name: string
    amount: number
    installmentAmount: number
    startInstallment: number
    endInstallment: number
  }[]
  lock: EditLock
}

/** Everything the edit form needs, plus whether financial fields are locked (RF-15, RF-18). */
export class GetPurchaseEditContextUseCase {
  constructor(
    private readonly repo: IPurchasesRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(pmId: string, userId: string): Promise<PurchaseEditContext> {
    const purchase = await this.repo.findPurchaseForEdit(pmId, userId)
    if (!purchase) throw new PurchaseNotFoundError()

    const lock = await resolveEditLock(this.repo, purchase, this.now())

    return {
      purchaseId: purchase.purchaseId,
      cardId: purchase.cardId,
      description: purchase.description,
      category: purchase.category,
      purchaseDate: purchase.purchaseDate,
      installmentsCount: purchase.installmentsCount,
      kind: purchase.kind,
      subscriptionId: purchase.subscriptionId,
      subscriptionAmount: purchase.subscriptionAmount,
      members: purchase.members.map(m => ({
        memberId: m.memberId,
        name: m.name,
        amount: m.amount,
        installmentAmount: m.installmentAmount,
        startInstallment: m.startInstallment,
        endInstallment: m.endInstallment,
      })),
      lock,
    }
  }
}
