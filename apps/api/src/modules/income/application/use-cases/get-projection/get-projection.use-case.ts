import {
  resolveProjectionMember,
  taxSettingsOf,
} from '@/modules/income/application/resolve-projection-member'
import {
  buildCashflow,
  carryPaymentsOverGross,
  defaultExtraDate,
  type ExtraReceipt,
  type InvoicePayment,
  monthlyRateOf,
  netInvoiceBills,
  openingFromPreviousMonth,
} from '@/modules/income/domain/cashflow'
import { toLocalIsoDate } from '@/modules/income/domain/period'
import {
  type ExtraIncomeEntry,
  type MonthRef,
  monthSequence,
  shiftMonth,
} from '@/modules/income/domain/projection'
import type { IIncomeRepository } from '@/modules/income/domain/repositories/income.repository.interface'
import { vacationPaymentDate } from '@/modules/income/domain/vacation'
import type { ProjectionQuery, ProjectionView } from '@/modules/income/http/dto/income.dto'

export const PROJECTION_MONTHS = 12

const pad = (value: number) => String(value).padStart(2, '0')
const index = (month: number, year: number) => year * 12 + month
const lastDayOf = (year: number, month: number) =>
  new Date(Date.UTC(year, month + 1, 0)).getUTCDate()

/** Generates recurring fixed expenses (internet, rent…) up to a date before they are read. */
export type EnsureFixedExpensesUntil = (userId: string, untilDate: string) => Promise<void>

/** Dated receipt of an extra income: vacation 2 days before it starts; others on their day. */
function toReceipt(extra: ExtraIncomeEntry, salaryPayDay: number | null): ExtraReceipt {
  const date =
    extra.kind === 'vacation' && extra.startDate
      ? vacationPaymentDate(extra.startDate)
      : extra.receivedDay
        ? `${extra.year}-${pad(extra.month + 1)}-${pad(Math.min(extra.receivedDay, lastDayOf(extra.year, extra.month)))}`
        : defaultExtraDate(extra.kind, extra.year, extra.month, salaryPayDay)
  return {
    id: extra.id,
    kind: extra.kind,
    description: extra.description,
    amount: extra.amount,
    date,
    startDate: extra.startDate,
    endDate: extra.endDate,
  }
}

export class GetProjectionUseCase {
  constructor(
    private readonly repo: IIncomeRepository,
    private readonly now: () => Date = () => new Date(),
    private readonly ensureFixedExpensesUntil: EnsureFixedExpensesUntil = async () => {},
  ) {}

  async execute(userId: string, query: ProjectionQuery): Promise<ProjectionView> {
    const now = this.now()
    const today = toLocalIsoDate(now)
    const settings = await this.repo.findSettings(userId)

    // The flow starts at the reserve's month (or the current one) with what came in the month
    // before it, and walks every event from there. Past periods start the same way, untracked.
    const balanceDate = settings?.balanceDate ?? today
    const [by, bm] = balanceDate.split('-').map(Number)
    const balanceMonth = { month: bm - 1, year: by }
    const requested = {
      month: query.month ?? now.getMonth(),
      year: query.year ?? now.getFullYear(),
    }
    const fromBalance =
      index(requested.month, requested.year) >= index(balanceMonth.month, balanceMonth.year)
    const start = fromBalance ? balanceMonth : requested
    const skip = index(requested.month, requested.year) - index(start.month, start.year)
    const months = monthSequence(start.month, start.year, skip + PROJECTION_MONTHS)

    const first = months[0]
    // Bills are read one month past the window: the surplus of the last month shown only goes to
    // the reserve if the cycle after it pays itself (PRD reserva-sobra-sem-uso RF-8)
    const lookahead = shiftMonth(months[months.length - 1], 1)
    const fromDate = `${first.year}-${pad(first.month + 1)}-01`
    const toDate = `${lookahead.year}-${pad(lookahead.month + 1)}-${pad(lastDayOf(lookahead.year, lookahead.month))}`

    const [salaries, deductions, extras] = await Promise.all([
      this.repo.listSalaries(userId),
      this.repo.listDeductions(userId),
      this.repo.listExtras(userId),
      this.ensureFixedExpensesUntil(userId, toDate),
    ])
    const member = await resolveProjectionMember(this.repo, userId, settings)

    // Without "my member" there are no bills; income is still projected
    const [memberCardBills, invoicePayments, fixedBills] = member
      ? await Promise.all([
          this.repo.sumCardInstallmentsByMonth(member.id, userId, first, lookahead),
          this.repo.listInvoicePayments(userId, lookahead),
          this.repo.listFixedExpenseInstallments(member.id, userId, fromDate, toDate),
        ])
      : [[], [], []]
    // Advance invoice payments are not part of the flow: each invoice only shows what is left
    // to pay on its due date; what was paid beyond a (since reduced) invoice rolls over as credit
    const cardBills = netInvoiceBills(
      memberCardBills,
      await this.withCreditRollOver(userId, invoicePayments, lookahead),
    )

    const salaryPayDay = settings?.salaryPayDay ?? null
    // Day 00 sorts before day 01, so every event of the first month counts
    const flowStart = `${first.year}-${pad(first.month + 1)}-00`
    // The reserve is only known from its month on (null = no limit)
    const reserveBalance = fromBalance ? (settings?.emergencyReserve ?? null) : null
    // Surplus to the reserve is on by default
    const saveSurplus = settings?.saveSurplus ?? true
    const cdiAnnualRate = settings?.cdiAnnualRate ?? null
    const cdiPercentage = settings?.cdiPercentage ?? null
    // Past periods (before the reserve month) simulate neither deposits nor yield
    const reserveRule = {
      saveSurplus: fromBalance && saveSurplus,
      monthlyRate: fromBalance ? monthlyRateOf(cdiAnnualRate, cdiPercentage) : 0,
    }
    const income = {
      salaries,
      deductionsTotal: deductions.reduce((total, d) => total + d.amount, 0),
      taxes: taxSettingsOf(settings),
      salaryPayDay,
      extras: extras.map(extra => toReceipt(extra, salaryPayDay)),
    }
    const opening = openingFromPreviousMonth(first, income)
    const cashflow = buildCashflow({
      ...income,
      months,
      balanceDate: flowStart,
      openingBalance: opening.withExtras,
      openingBalanceWithoutExtras: opening.withoutExtras,
      reserveBalance,
      reserveRule,
      cardBills,
      fixedBills,
    })

    return {
      memberId: member?.id ?? null,
      balanceDate: flowStart,
      emergencyReserve: reserveBalance,
      reserveRule: { simulated: fromBalance, saveSurplus, cdiAnnualRate, cdiPercentage },
      months: cashflow.slice(skip),
    }
  }

  private async withCreditRollOver(userId: string, payments: InvoicePayment[], until: MonthRef) {
    if (payments.length === 0) return payments
    const first = payments.reduce(
      (min, p) => (p.year * 12 + p.month < min.year * 12 + min.month ? p : min),
      payments[0],
    )
    const grossTotals = await this.repo.listInvoiceGrossTotals(
      userId,
      { month: first.month, year: first.year },
      until,
    )
    return carryPaymentsOverGross(payments, grossTotals)
  }
}
