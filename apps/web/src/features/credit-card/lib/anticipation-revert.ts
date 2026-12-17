type RevertablePurchase = {
  anticipatedInstallmentsCount?: number | null
  members: { perInstallmentAmount: number }[]
}

/** Count and amount (in reais) of anticipated installments shown in the current invoice. */
export function getRevertSummary(purchase: RevertablePurchase) {
  const count = purchase.anticipatedInstallmentsCount ?? 0
  const perInstallment = purchase.members.reduce(
    (sum, member) => sum + member.perInstallmentAmount / 100,
    0,
  )
  return { count, amount: perInstallment * count }
}
