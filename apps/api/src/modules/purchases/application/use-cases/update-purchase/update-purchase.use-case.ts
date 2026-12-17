import { computeInvoiceStatus } from '@/modules/invoices/domain/invoice-status'
import { assertWithinCardLimit } from '@/modules/purchases/application/services/assert-within-card-limit'
import { resolveEditLock } from '@/modules/purchases/application/services/resolve-edit-lock'
import type { EditLockReason } from '@/modules/purchases/domain/edit-lock'
import {
  InvalidPurchaseEditError,
  PurchaseFinancialEditLockedError,
  PurchaseNotFoundError,
  PurchaseTargetInvoiceClosedError,
} from '@/modules/purchases/domain/errors/purchases.errors'
import { resolveFirstInvoice } from '@/modules/purchases/domain/first-invoice'
import {
  datePart,
  editShapeIssues,
  hasFinancialChange,
  type PurchaseEditInput,
} from '@/modules/purchases/domain/purchase-edit'
import type {
  IPurchasesRepository,
  PurchaseCard,
  PurchaseEditChanges,
  PurchaseForEdit,
} from '@/modules/purchases/domain/repositories/purchases.repository.interface'
import type { ManualClosing } from '@/utils/resolve-invoice-competence'
import { resolveTargetPeriod } from '@/utils/resolve-target-period'

export type UpdatePurchaseInput = PurchaseEditInput & { applyToSubscription?: boolean }

export type UpdatePurchaseResult = {
  purchaseId: string
  financial: boolean
  appliedToSubscription: boolean
}

const LOCK_MESSAGES: Record<EditLockReason, string> = {
  anticipated: 'Compra com parcelas antecipadas - só descrição e categoria podem ser alteradas',
  invoice_paid: 'Fatura paga - só descrição e categoria podem ser alteradas',
  invoice_closed: 'Fatura fechada - só descrição e categoria podem ser alteradas',
}

const periodIndex = ({ month, year }: { month: number; year: number }) => year * 12 + month

/**
 * Edits a purchase (RF-12 to RF-21). Text always changes; money (date, installments,
 * members) only while none of its installments is settled, and then the whole split is
 * rebuilt in the invoices of the new date.
 */
export class UpdatePurchaseUseCase {
  constructor(
    private readonly repo: IPurchasesRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(
    pmId: string,
    userId: string,
    input: UpdatePurchaseInput,
  ): Promise<UpdatePurchaseResult> {
    const purchase = await this.repo.findPurchaseForEdit(pmId, userId)
    if (!purchase) throw new PurchaseNotFoundError()

    const [issue] = editShapeIssues(purchase, input)
    if (issue) throw new InvalidPurchaseEditError(issue.message)

    const financial = hasFinancialChange(purchase, input)
    const changes: PurchaseEditChanges = {
      purchaseId: purchase.purchaseId,
      description: input.description,
      category: input.category,
    }
    if (financial) changes.rebuild = await this.planRebuild(purchase, userId, input)

    // Only an active subscription can be adjusted (subscriptionAmount is null otherwise).
    const { subscriptionId } = purchase
    const appliedToSubscription =
      !!input.applyToSubscription && !!subscriptionId && purchase.subscriptionAmount !== null
    if (appliedToSubscription && subscriptionId) {
      const [member] = input.members
      changes.subscription = {
        id: subscriptionId,
        amount: Math.round(member.amount / input.installmentsCount),
      }
    }

    await this.repo.applyPurchaseEdit(changes)
    return { purchaseId: purchase.purchaseId, financial, appliedToSubscription }
  }

  private async planRebuild(
    purchase: PurchaseForEdit,
    userId: string,
    input: UpdatePurchaseInput,
  ): Promise<NonNullable<PurchaseEditChanges['rebuild']>> {
    const today = this.now()

    const lock = await resolveEditLock(this.repo, purchase, today)
    if (lock.financialLocked && lock.reason)
      throw new PurchaseFinancialEditLockedError(LOCK_MESSAGES[lock.reason])

    const memberIds = input.members.map(m => m.id)
    const active = await this.repo.findActiveMembers(memberIds)
    if (active.length !== new Set(memberIds).size) {
      throw new InvalidPurchaseEditError(
        'Um ou mais membros foram excluídos e não podem ter novas despesas',
      )
    }

    const card = await this.repo.findCardByOwner(purchase.cardId, userId)
    if (!card) throw new PurchaseNotFoundError()
    const manualClosings = await this.repo.findManualClosings(card.id)
    const purchaseDate = datePart(input.purchaseDate)
    // Same date, same invoice: a subscription charge caught up into a later invoice than
    // its date's (already closed) one keeps it. Only a new date moves the purchase (RF-17).
    const target =
      purchaseDate === purchase.purchaseDate
        ? purchase.firstInvoice
        : this.invoiceOfDate(purchaseDate, card, purchase.kind, manualClosings)
    const closedAt =
      manualClosings.find(c => c.month === target.month && c.year === target.year)?.closedAt ?? null
    await this.assertTargetOpen(card, { ...target, closedAt }, today)

    // Loans are billed on the card but do not consume its limit.
    if (purchase.kind !== 'loan') {
      const { targetMonth, targetYear } = resolveTargetPeriod(
        card.dueDay,
        undefined,
        undefined,
        today,
      )
      const from = periodIndex({ month: targetMonth, year: targetYear })
      await assertWithinCardLimit(this.repo, card, {
        newTotal: input.members.reduce((sum, m) => sum + m.amount, 0),
        ownUnpaid: purchase.installments
          .filter(i => i.paidAt === null && periodIndex(i) >= from)
          .reduce((sum, i) => sum + i.amount, 0),
        today,
      })
    }

    return {
      cardId: card.id,
      dueDay: card.dueDay,
      purchaseDate,
      installmentsCount: input.installmentsCount,
      firstInvoice: target,
      members: input.members,
    }
  }

  private invoiceOfDate(
    purchaseDate: string,
    card: PurchaseCard,
    kind: PurchaseForEdit['kind'],
    manualClosings: ManualClosing[],
  ): { month: number; year: number } {
    const { invoiceMonth, invoiceYear } = resolveFirstInvoice(
      new Date(`${purchaseDate}T00:00:00`),
      card,
      kind,
      manualClosings,
    )
    return { month: invoiceMonth, year: invoiceYear }
  }

  /** The new first invoice must still be open: closed or paid invoices never change. */
  private async assertTargetOpen(
    card: PurchaseCard,
    { month, year, closedAt }: { month: number; year: number; closedAt: string | null },
    today: Date,
  ): Promise<void> {
    const { grossTotal, paymentsTotal, creditIn } = await this.repo.findInvoiceBalance(card.id, {
      month,
      year,
    })
    const { status } = computeInvoiceStatus({
      month,
      year,
      card,
      closedAt,
      grossTotal,
      paymentsTotal: paymentsTotal + creditIn,
      today,
    })
    if (status !== 'open') throw new PurchaseTargetInvoiceClosedError()
  }
}
