import type { TaxSettings } from '@/modules/income/domain/payroll-taxes'
import type {
  IIncomeRepository,
  IncomeSettingsRecord,
  MemberRef,
} from '@/modules/income/domain/repositories/income.repository.interface'

/** Defaults while the user never saved settings: CLT withholdings on, no dependents. */
export function taxSettingsOf(settings: IncomeSettingsRecord | null): TaxSettings {
  return {
    calculateTaxes: settings?.calculateTaxes ?? true,
    dependents: settings?.dependents ?? 0,
  }
}

/**
 * "My member" for the projection: the configured one while it is still active, otherwise the
 * user's titular member; null when neither exists.
 */
export async function resolveProjectionMember(
  repo: IIncomeRepository,
  userId: string,
  settings: IncomeSettingsRecord | null,
): Promise<MemberRef | null> {
  if (settings?.memberId) {
    const configured = await repo.findOwnedActiveMember(settings.memberId, userId)
    if (configured) return configured
  }
  return repo.findTitularMember(userId)
}
