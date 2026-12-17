import { type DbOrTx, getOrCreateInvoice } from '@/db/queries/invoices'
import { installments, purchaseMembers } from '@/db/schema'
import {
  type MemberShareInput,
  type PlannedMemberShare,
  planMemberShares,
} from '@/modules/purchases/domain/purchase-plan'
import type { InvoicePeriod } from '@/utils/invoice-dates'

export type InsertedMemberShare = Omit<PlannedMemberShare, 'installments'> & {
  purchaseMemberId: string
}

/**
 * Persists the members' split of a purchase and one installment per invoice of each
 * member's range, creating missing invoices. Shared by purchase creation and edition;
 * run it inside the caller's transaction.
 */
export async function insertPurchaseMembers(
  tx: DbOrTx,
  params: {
    purchaseId: string
    cardId: string
    dueDay: number
    firstInvoice: InvoicePeriod
    installmentsCount: number
    members: MemberShareInput[]
  },
): Promise<InsertedMemberShare[]> {
  const { purchaseId, cardId, dueDay, firstInvoice, installmentsCount, members } = params
  const shares = planMemberShares({ firstInvoice, installmentsCount, members })

  const invoiceIds = new Map<string, string>()
  const invoiceIdOf = async ({ month, year }: InvoicePeriod) => {
    const key = `${year}-${month}`
    let id = invoiceIds.get(key)
    if (!id) {
      id = (await getOrCreateInvoice(tx, { cardId, month, year, dueDay })).id
      invoiceIds.set(key, id)
    }
    return id
  }

  const inserted: InsertedMemberShare[] = []
  for (const { installments: planned, ...share } of shares) {
    const [pm] = await tx
      .insert(purchaseMembers)
      .values({
        purchaseId,
        memberId: share.memberId,
        amount: share.amount,
        installmentAmount: share.installmentAmount,
        startInstallment: share.startInstallment,
        endInstallment: share.endInstallment,
      })
      .returning({ id: purchaseMembers.id })

    const rows: (typeof installments.$inferInsert)[] = []
    for (const installment of planned) {
      rows.push({
        purchaseMemberId: pm.id,
        invoiceId: await invoiceIdOf(installment),
        memberId: share.memberId,
        number: installment.number,
        amount: installment.amount,
      })
    }
    if (rows.length > 0) await tx.insert(installments).values(rows)

    inserted.push({ ...share, purchaseMemberId: pm.id })
  }
  return inserted
}
