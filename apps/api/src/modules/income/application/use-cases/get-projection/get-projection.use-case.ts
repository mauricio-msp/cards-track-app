import {
  resolveProjectionMember,
  taxSettingsOf,
} from '@/modules/income/application/resolve-projection-member'
import {
  allocateInvoicePayments,
  buildCashflow,
  carryPaymentsOverGross,
  defaultExtraDate,
  type ExtraReceipt,
  type InvoicePayment,
} from '@/modules/income/domain/cashflow'
import { toLocalIsoDate } from '@/modules/income/domain/period'
import {
  type ExtraIncomeEntry,
  type MonthRef,
  monthSequence,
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

    // The account balance is known on balanceDate (or today): the flow walks forward from it.
    // Periods before that month have no known balance and start from zero.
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
    const last = months[months.length - 1]
    const fromDate = `${first.year}-${pad(first.month + 1)}-01`
    const toDate = `${last.year}-${pad(last.month + 1)}-${pad(lastDayOf(last.year, last.month))}`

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
          this.repo.sumCardInstallmentsByMonth(member.id, userId, first, last),
          this.repo.listInvoicePayments(userId, last),
          this.repo.listFixedExpenseInstallments(member.id, userId, fromDate, toDate),
        ])
      : [[], [], []]
    // Partial invoice payments leave the account on their own date; what was paid beyond a
    // (since reduced) invoice rolls over as credit to the next ones; each invoice is net.
    const { cardBills, cardPayments } = allocateInvoicePayments(
      memberCardBills,
      await this.withCreditRollOver(userId, invoicePayments, last),
    )

    const salaryPayDay = settings?.salaryPayDay ?? null
    const flowStart = fromBalance ? balanceDate : `${first.year}-${pad(first.month + 1)}-00`
    const cashflow = buildCashflow({
      months,
      balanceDate: flowStart,
      openingBalance: fromBalance ? (settings?.savingsBalance ?? 0) : 0,
      salaries,
      deductionsTotal: deductions.reduce((total, d) => total + d.amount, 0),
      taxes: taxSettingsOf(settings),
      salaryPayDay,
      extras: extras.map(extra => toReceipt(extra, salaryPayDay)),
      cardBills,
      cardPayments,
      fixedBills,
    })

    return {
      memberId: member?.id ?? null,
      balanceDate: flowStart,
      months: cashflow.slice(skip),
    }
  }

  private async withCreditRollOver(userId: string, payments: InvoicePayment[], last: MonthRef) {
    if (payments.length === 0) return payments
    const first = payments.reduce(
      (min, p) => (p.year * 12 + p.month < min.year * 12 + min.month ? p : min),
      payments[0],
    )
    const grossTotals = await this.repo.listInvoiceGrossTotals(
      userId,
      { month: first.month, year: first.year },
      last,
    )
    return carryPaymentsOverGross(payments, grossTotals)
  }
}
