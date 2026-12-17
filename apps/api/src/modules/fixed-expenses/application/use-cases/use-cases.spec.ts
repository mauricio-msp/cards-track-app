import { describe, expect, it, vi } from 'vitest'

import { CreateFixedExpenseUseCase } from '@/modules/fixed-expenses/application/use-cases/create-fixed-expense/create-fixed-expense.use-case'
import { DeleteFixedExpenseUseCase } from '@/modules/fixed-expenses/application/use-cases/delete-fixed-expense/delete-fixed-expense.use-case'
import { EndRecurringFixedExpenseUseCase } from '@/modules/fixed-expenses/application/use-cases/end-recurring-fixed-expense/end-recurring-fixed-expense.use-case'
import { GetFixedExpenseUseCase } from '@/modules/fixed-expenses/application/use-cases/get-fixed-expense/get-fixed-expense.use-case'
import { GetFixedExpensesUseCase } from '@/modules/fixed-expenses/application/use-cases/get-fixed-expenses/get-fixed-expenses.use-case'
import { GetMemberFixedExpensesUseCase } from '@/modules/fixed-expenses/application/use-cases/get-member-fixed-expenses/get-member-fixed-expenses.use-case'
import { GetPendingEstimatesUseCase } from '@/modules/fixed-expenses/application/use-cases/get-pending-estimates/get-pending-estimates.use-case'
import { PayOverdueInstallmentsUseCase } from '@/modules/fixed-expenses/application/use-cases/pay-overdue-installments/pay-overdue-installments.use-case'
import { UpdateFixedExpenseInstallmentUseCase } from '@/modules/fixed-expenses/application/use-cases/update-fixed-expense-installment/update-fixed-expense-installment.use-case'
import { UpdateFixedExpenseUseCase } from '@/modules/fixed-expenses/application/use-cases/update-fixed-expense/update-fixed-expense.use-case'
import {
  FixedExpenseDueDateChangeNotAllowedError,
  FixedExpenseInstallmentNotFoundError,
  FixedExpenseKindChangeNotAllowedError,
  FixedExpenseMemberNotFoundError,
  FixedExpenseNotFoundError,
  FixedExpenseNotRecurringError,
} from '@/modules/fixed-expenses/domain/errors/fixed-expenses.errors'
import type {
  FixedExpenseWithInstallments,
  IFixedExpensesRepository,
} from '@/modules/fixed-expenses/domain/repositories/fixed-expenses.repository.interface'

const USER_ID = 'user-1'
const EXPENSE_ID = '0190f3a0-0000-7000-8000-000000000010'
const MEMBER_ID = '0190f3a0-0000-7000-8000-000000000002'
const NOW = new Date(2026, 11, 1, 10, 0, 0) // 2026-12-01 local

const makeRepo = (overrides: Partial<IFixedExpensesRepository> = {}): IFixedExpensesRepository => ({
  findOwnedActiveMember: vi.fn().mockResolvedValue({ id: MEMBER_ID }),
  create: vi.fn().mockResolvedValue({ id: EXPENSE_ID }),
  findAllByUser: vi.fn().mockResolvedValue([]),
  findByIdAndUser: vi.fn().mockResolvedValue(null),
  update: vi.fn(),
  delete: vi.fn(),
  updateInstallment: vi.fn(),
  markOverdueAsPaid: vi.fn().mockResolvedValue(0),
  findMemberInstallmentsInRange: vi.fn().mockResolvedValue([]),
  extendRecurring: vi.fn(),
  endRecurring: vi.fn(),
  applyKindSwitch: vi.fn(),
  ...overrides,
})

const expense = (
  overrides: Partial<FixedExpenseWithInstallments> = {},
): FixedExpenseWithInstallments => ({
  id: EXPENSE_ID,
  name: 'Financiamento',
  kind: 'installment',
  endedOn: null,
  variableAmount: false,
  memberId: MEMBER_ID,
  memberName: 'Eu',
  dueDay: 7,
  firstDueDate: '2026-01-07',
  installmentsCount: 3,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  installments: [
    {
      number: 1,
      dueDate: '2026-01-07',
      amount: 207000,
      isEstimated: false,
      paidAt: new Date('2026-01-07T12:00:00Z'),
    },
    { number: 2, dueDate: '2026-02-07', amount: 207000, isEstimated: true, paidAt: null },
    { number: 3, dueDate: '2026-03-07', amount: 207000, isEstimated: true, paidAt: null },
  ],
  ...overrides,
})

describe('CreateFixedExpenseUseCase', () => {
  const input = {
    memberId: MEMBER_ID,
    name: 'Financiamento',
    kind: 'installment' as const,
    variableAmount: false,
    dueDay: 7,
    firstDueDate: '2026-01-07',
    installmentsCount: 37,
    amount: 207000,
  }

  it('creates the expense with the full schedule', async () => {
    const repo = makeRepo()
    const result = await new CreateFixedExpenseUseCase(repo).execute(USER_ID, input)

    expect(result).toEqual({ id: EXPENSE_ID })
    expect(repo.findOwnedActiveMember).toHaveBeenCalledWith(MEMBER_ID, USER_ID)
    const [data, schedule] = vi.mocked(repo.create).mock.calls[0]
    expect(data).toMatchObject({
      userId: USER_ID,
      firstDueDate: '2026-01-07',
      installmentsCount: 37,
    })
    expect(schedule).toHaveLength(37)
    expect(schedule.at(-1)?.dueDate).toBe('2029-01-07')
  })

  it('normalizes firstDueDate to the due day of the first month', async () => {
    const repo = makeRepo()
    await new CreateFixedExpenseUseCase(repo).execute(USER_ID, {
      ...input,
      firstDueDate: '2026-01-20',
    })

    expect(vi.mocked(repo.create).mock.calls[0][0].firstDueDate).toBe('2026-01-07')
  })

  it('rejects a member that does not belong to the user', async () => {
    const repo = makeRepo({ findOwnedActiveMember: vi.fn().mockResolvedValue(null) })

    await expect(
      new CreateFixedExpenseUseCase(repo).execute(USER_ID, input),
    ).rejects.toBeInstanceOf(FixedExpenseMemberNotFoundError)
    expect(repo.create).not.toHaveBeenCalled()
  })
})

describe('ownership checks', () => {
  it('throws not found for an expense of another user', async () => {
    const repo = makeRepo()

    await expect(
      new GetFixedExpenseUseCase(repo).execute(EXPENSE_ID, USER_ID),
    ).rejects.toBeInstanceOf(FixedExpenseNotFoundError)
    await expect(
      new UpdateFixedExpenseUseCase(repo).execute(EXPENSE_ID, USER_ID, { name: 'x' }),
    ).rejects.toBeInstanceOf(FixedExpenseNotFoundError)
    await expect(
      new DeleteFixedExpenseUseCase(repo).execute(EXPENSE_ID, USER_ID),
    ).rejects.toBeInstanceOf(FixedExpenseNotFoundError)
    await expect(
      new PayOverdueInstallmentsUseCase(repo).execute(EXPENSE_ID, USER_ID),
    ).rejects.toBeInstanceOf(FixedExpenseNotFoundError)
    await expect(
      new UpdateFixedExpenseInstallmentUseCase(repo).execute(EXPENSE_ID, 1, USER_ID, {
        paid: true,
      }),
    ).rejects.toBeInstanceOf(FixedExpenseNotFoundError)
    expect(repo.update).not.toHaveBeenCalled()
    expect(repo.delete).not.toHaveBeenCalled()
    expect(repo.updateInstallment).not.toHaveBeenCalled()
    expect(repo.markOverdueAsPaid).not.toHaveBeenCalled()
  })

  it('scopes update and delete writes to the owner', async () => {
    const repo = makeRepo({ findByIdAndUser: vi.fn().mockResolvedValue(expense()) })

    await new UpdateFixedExpenseUseCase(repo).execute(EXPENSE_ID, USER_ID, { name: 'Novo' })
    await new DeleteFixedExpenseUseCase(repo).execute(EXPENSE_ID, USER_ID)

    expect(repo.update).toHaveBeenCalledWith(EXPENSE_ID, USER_ID, { name: 'Novo' })
    expect(repo.delete).toHaveBeenCalledWith(EXPENSE_ID, USER_ID)
  })

  it('queries member installments scoped to the user', async () => {
    const repo = makeRepo()
    await new GetMemberFixedExpensesUseCase(repo, () => NOW).execute(MEMBER_ID, 'other-user', {})

    expect(repo.findMemberInstallmentsInRange).toHaveBeenCalledWith(
      MEMBER_ID,
      'other-user',
      expect.any(String),
      expect.any(String),
    )
  })

  it('rejects moving an expense to a member of another user', async () => {
    const repo = makeRepo({
      findByIdAndUser: vi.fn().mockResolvedValue(expense()),
      findOwnedActiveMember: vi.fn().mockResolvedValue(null),
    })

    await expect(
      new UpdateFixedExpenseUseCase(repo).execute(EXPENSE_ID, USER_ID, { memberId: MEMBER_ID }),
    ).rejects.toBeInstanceOf(FixedExpenseMemberNotFoundError)
    expect(repo.update).not.toHaveBeenCalled()
  })
})

describe('GetFixedExpenseUseCase', () => {
  it('returns summary and ordered installments', async () => {
    const repo = makeRepo({ findByIdAndUser: vi.fn().mockResolvedValue(expense()) })
    const result = await new GetFixedExpenseUseCase(repo).execute(EXPENSE_ID, USER_ID)

    expect(result.fixedExpense).toMatchObject({ paidCount: 1, remainingAmount: 414000 })
    expect(result.installments.map(i => i.number)).toEqual([1, 2, 3])
    expect(result.installments[0].paidAt).toBe('2026-01-07T12:00:00.000Z')
  })
})

describe('UpdateFixedExpenseInstallmentUseCase', () => {
  const run = (
    repo: IFixedExpensesRepository,
    number: number,
    data: { amount?: number; paid?: boolean },
  ) =>
    new UpdateFixedExpenseInstallmentUseCase(repo, () => NOW).execute(
      EXPENSE_ID,
      number,
      USER_ID,
      data,
    )

  it('confirms the amount and propagates it to later estimated installments', async () => {
    const repo = makeRepo({ findByIdAndUser: vi.fn().mockResolvedValue(expense()) })
    await run(repo, 2, { amount: 190232 })

    expect(repo.updateInstallment).toHaveBeenCalledWith(
      EXPENSE_ID,
      2,
      { amount: 190232, isEstimated: false },
      { numbers: [3], amount: 190232 },
    )
  })

  it('marks as paid with the current time and unmarks with null', async () => {
    const repo = makeRepo({ findByIdAndUser: vi.fn().mockResolvedValue(expense()) })

    await run(repo, 2, { paid: true })
    expect(repo.updateInstallment).toHaveBeenLastCalledWith(EXPENSE_ID, 2, { paidAt: NOW }, null)

    await run(repo, 1, { paid: false })
    expect(repo.updateInstallment).toHaveBeenLastCalledWith(EXPENSE_ID, 1, { paidAt: null }, null)
  })

  it('keeps the original payment date when re-marking a paid installment', async () => {
    const repo = makeRepo({ findByIdAndUser: vi.fn().mockResolvedValue(expense()) })
    await run(repo, 1, { paid: true })

    expect(repo.updateInstallment).toHaveBeenCalledWith(
      EXPENSE_ID,
      1,
      { paidAt: new Date('2026-01-07T12:00:00Z') },
      null,
    )
  })

  it('throws when the installment number does not exist', async () => {
    const repo = makeRepo({ findByIdAndUser: vi.fn().mockResolvedValue(expense()) })

    await expect(run(repo, 99, { paid: true })).rejects.toBeInstanceOf(
      FixedExpenseInstallmentNotFoundError,
    )
  })
})

describe('PayOverdueInstallmentsUseCase', () => {
  it('marks installments due until today (local date)', async () => {
    const repo = makeRepo({
      findByIdAndUser: vi.fn().mockResolvedValue(expense()),
      markOverdueAsPaid: vi.fn().mockResolvedValue(2),
    })
    const result = await new PayOverdueInstallmentsUseCase(repo, () => NOW).execute(
      EXPENSE_ID,
      USER_ID,
    )

    expect(result).toEqual({ updated: 2 })
    expect(repo.markOverdueAsPaid).toHaveBeenCalledWith(EXPENSE_ID, '2026-12-01', NOW)
  })
})

describe('GetMemberFixedExpensesUseCase', () => {
  it('defaults to the current calendar month', async () => {
    const repo = makeRepo()
    await new GetMemberFixedExpensesUseCase(repo, () => NOW).execute(MEMBER_ID, USER_ID, {})

    expect(repo.findMemberInstallmentsInRange).toHaveBeenCalledWith(
      MEMBER_ID,
      USER_ID,
      '2026-12-01',
      '2026-12-31',
    )
  })

  it('uses the 0-based month filter and maps installments', async () => {
    const repo = makeRepo({
      findMemberInstallmentsInRange: vi.fn().mockResolvedValue([
        {
          fixedExpenseId: EXPENSE_ID,
          name: 'Financiamento',
          installmentsCount: 37,
          installment: {
            number: 2,
            dueDate: '2026-02-07',
            amount: 207000,
            isEstimated: false,
            paidAt: null,
          },
        },
      ]),
    })
    const items = await new GetMemberFixedExpensesUseCase(repo, () => NOW).execute(
      MEMBER_ID,
      USER_ID,
      {
        month: 1,
        year: 2028,
      },
    )

    expect(repo.findMemberInstallmentsInRange).toHaveBeenCalledWith(
      MEMBER_ID,
      USER_ID,
      '2028-02-01',
      '2028-02-29',
    )
    expect(items[0].installment).toEqual({
      number: 2,
      dueDate: '2026-02-07',
      amount: 207000,
      isEstimated: false,
      paidAt: null,
    })
  })
})

describe('recurring fixed expenses', () => {
  const recurring = (overrides: Partial<FixedExpenseWithInstallments> = {}) =>
    expense({
      name: 'Internet',
      kind: 'recurring',
      installmentsCount: null,
      dueDay: 10,
      firstDueDate: '2026-12-10',
      installments: [
        { number: 1, dueDate: '2026-12-10', amount: 9990, isEstimated: false, paidAt: null },
        { number: 2, dueDate: '2027-01-10', amount: 9990, isEstimated: false, paidAt: null },
        { number: 3, dueDate: '2027-02-10', amount: 9990, isEstimated: false, paidAt: null },
      ],
      ...overrides,
    })

  it('creates months up to the 12-month horizon, all known (not estimated), with no count', async () => {
    const repo = makeRepo()
    await new CreateFixedExpenseUseCase(repo, () => NOW).execute(USER_ID, {
      memberId: MEMBER_ID,
      name: 'Internet',
      kind: 'recurring',
      variableAmount: false,
      dueDay: 10,
      firstDueDate: '2026-12-10',
      amount: 9990,
    })
    const [data, schedule] = vi.mocked(repo.create).mock.calls[0]
    expect(data).toMatchObject({ kind: 'recurring', installmentsCount: null })
    expect(schedule.at(-1)?.dueDate).toBe('2027-12-10')
    expect(schedule.every(entry => !entry.isEstimated)).toBe(true)
  })

  it('applies a price change to every later unpaid month', async () => {
    const repo = makeRepo({ findByIdAndUser: vi.fn().mockResolvedValue(recurring()) })
    await new UpdateFixedExpenseInstallmentUseCase(repo, () => NOW).execute(
      EXPENSE_ID,
      2,
      USER_ID,
      { amount: 11990 },
    )
    expect(repo.updateInstallment).toHaveBeenCalledWith(
      EXPENSE_ID,
      2,
      { amount: 11990, isEstimated: false },
      { numbers: [3], amount: 11990, onlyEstimated: false },
    )
  })

  it('generates recurring months before listing', async () => {
    const repo = makeRepo()
    await new GetFixedExpensesUseCase(repo, () => NOW).execute(USER_ID)
    expect(repo.extendRecurring).toHaveBeenCalledWith(USER_ID, '2027-12-31')
  })

  it('sums only the next 12 unpaid bills of a recurring expense (13 generated months)', async () => {
    // Regression BUG-04: horizon = current month + 12 → 13 bills; "Próximas 12 contas" must sum 12
    const installments = Array.from({ length: 13 }, (_, i) => ({
      number: i + 1,
      dueDate: `${2026 + Math.floor((11 + i) / 12)}-${String(((11 + i) % 12) + 1).padStart(2, '0')}-08`,
      amount: 25000,
      isEstimated: false,
      paidAt: null,
    }))
    const repo = makeRepo({
      findAllByUser: vi.fn().mockResolvedValue([recurring({ installments })]),
    })
    const fixedExpenses = await new GetFixedExpensesUseCase(repo, () => NOW).execute(USER_ID)
    expect(fixedExpenses[0].remainingAmount).toBe(12 * 25000)
  })

  it('keeps the full remaining amount for installment expenses', async () => {
    const repo = makeRepo({ findAllByUser: vi.fn().mockResolvedValue([expense()]) })
    const fixedExpenses = await new GetFixedExpensesUseCase(repo, () => NOW).execute(USER_ID)
    expect(fixedExpenses[0].remainingAmount).toBe(2 * 207000)
  })

  it('ends only recurring expenses', async () => {
    const repo = makeRepo({ findByIdAndUser: vi.fn().mockResolvedValue(expense()) })
    await expect(
      new EndRecurringFixedExpenseUseCase(repo).execute(EXPENSE_ID, USER_ID, {
        lastDueDate: '2027-01-10',
      }),
    ).rejects.toBeInstanceOf(FixedExpenseNotRecurringError)

    const ok = makeRepo({ findByIdAndUser: vi.fn().mockResolvedValue(recurring()) })
    await new EndRecurringFixedExpenseUseCase(ok).execute(EXPENSE_ID, USER_ID, {
      lastDueDate: '2027-01-10',
    })
    expect(ok.endRecurring).toHaveBeenCalledWith(EXPENSE_ID, '2027-01-10')
  })
})

describe('CreateFixedExpenseUseCase — installments already paid', () => {
  it('marks the first N installments as paid on creation', async () => {
    const repo = makeRepo()
    await new CreateFixedExpenseUseCase(repo, () => NOW).execute(USER_ID, {
      memberId: MEMBER_ID,
      name: 'Financiamento',
      kind: 'installment',
      variableAmount: false,
      dueDay: 7,
      firstDueDate: '2026-01-07',
      installmentsCount: 37,
      amount: 207000,
      paidInstallments: 11,
    })
    const schedule = vi.mocked(repo.create).mock.calls[0][1]
    expect(schedule.filter(entry => entry.paidAt).map(entry => entry.number)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
    ])
    expect(schedule[11].paidAt).toBeNull()
  })
})

describe('variable-amount recurring fixed expenses', () => {
  const energy = (installments: FixedExpenseWithInstallments['installments']) =>
    expense({
      name: 'Energia',
      kind: 'recurring',
      variableAmount: true,
      installmentsCount: null,
      dueDay: 10,
      firstDueDate: '2026-10-10',
      installments,
    })
  const month = (
    number: number,
    amount: number,
    isEstimated = true,
    paidAt: Date | null = null,
  ) => ({
    number,
    dueDate: `2026-${String(9 + number).padStart(2, '0')}-10`,
    amount,
    isEstimated,
    paidAt,
  })

  it('creates every month estimated by the approximate amount', async () => {
    const repo = makeRepo()
    await new CreateFixedExpenseUseCase(repo, () => NOW).execute(USER_ID, {
      memberId: MEMBER_ID,
      name: 'Energia',
      kind: 'recurring',
      variableAmount: true,
      dueDay: 10,
      firstDueDate: '2026-12-10',
      amount: 25000,
    })
    const [data, schedule] = vi.mocked(repo.create).mock.calls[0]
    expect(data).toMatchObject({ kind: 'recurring', variableAmount: true, installmentsCount: null })
    expect(schedule.every(entry => entry.isEstimated && entry.amount === 25000)).toBe(true)
  })

  it('stores variableAmount false for fixed recurring expenses', async () => {
    const repo = makeRepo()
    await new CreateFixedExpenseUseCase(repo, () => NOW).execute(USER_ID, {
      memberId: MEMBER_ID,
      name: 'Internet',
      kind: 'recurring',
      variableAmount: false,
      dueDay: 10,
      firstDueDate: '2026-12-10',
      amount: 9990,
    })
    expect(vi.mocked(repo.create).mock.calls[0][0]).toMatchObject({ variableAmount: false })
  })

  it('confirming a bill re-averages later estimates instead of copying the amount', async () => {
    const repo = makeRepo({
      findByIdAndUser: vi
        .fn()
        .mockResolvedValue(
          energy([month(1, 23000, false), month(2, 25000), month(3, 25000), month(4, 25000)]),
        ),
    })
    await new UpdateFixedExpenseInstallmentUseCase(repo, () => NOW).execute(
      EXPENSE_ID,
      2,
      USER_ID,
      { amount: 28000 },
    )
    expect(repo.updateInstallment).toHaveBeenCalledWith(
      EXPENSE_ID,
      2,
      { amount: 28000, isEstimated: false },
      [
        { number: 3, amount: 25500 },
        { number: 4, amount: 25500 },
      ],
    )
  })

  it('never makes an installment expense variable, even if asked', async () => {
    const repo = makeRepo()
    await new CreateFixedExpenseUseCase(repo, () => NOW).execute(USER_ID, {
      memberId: MEMBER_ID,
      name: 'Financiamento',
      kind: 'installment',
      variableAmount: true,
      dueDay: 7,
      firstDueDate: '2026-01-07',
      installmentsCount: 3,
      amount: 207000,
    })
    const [data, schedule] = vi.mocked(repo.create).mock.calls[0]
    expect(data).toMatchObject({ kind: 'installment', variableAmount: false })
    expect(schedule.map(entry => entry.isEstimated)).toEqual([false, true, true])
  })

  it('leaves paid estimated months and later confirmed months out of the propagation', async () => {
    const paidAt = new Date('2026-11-10T12:00:00Z')
    const repo = makeRepo({
      findByIdAndUser: vi
        .fn()
        .mockResolvedValue(
          energy([
            month(1, 25000),
            month(2, 25000, true, paidAt),
            month(3, 31000, false),
            month(4, 25000),
          ]),
        ),
    })
    await new UpdateFixedExpenseInstallmentUseCase(repo, () => NOW).execute(
      EXPENSE_ID,
      1,
      USER_ID,
      { amount: 23000 },
    )
    expect(vi.mocked(repo.updateInstallment).mock.calls[0][3]).toEqual([
      { number: 4, amount: 27000 },
    ])
  })

  it('confirms and pays an estimated month in one call', async () => {
    const repo = makeRepo({
      findByIdAndUser: vi.fn().mockResolvedValue(energy([month(1, 25000), month(2, 25000)])),
    })
    await new UpdateFixedExpenseInstallmentUseCase(repo, () => NOW).execute(
      EXPENSE_ID,
      1,
      USER_ID,
      { amount: 23000, paid: true },
    )
    expect(repo.updateInstallment).toHaveBeenCalledWith(
      EXPENSE_ID,
      1,
      { amount: 23000, isEstimated: false, paidAt: NOW },
      [{ number: 2, amount: 23000 }],
    )
  })

  it('PRD acceptance: 230 / 280 / 310 confirmed → next months estimated at 273,33', async () => {
    const repo = makeRepo({
      findByIdAndUser: vi
        .fn()
        .mockResolvedValue(
          energy([
            month(1, 23000, false),
            month(2, 28000, false),
            month(3, 25000),
            month(4, 25000),
          ]),
        ),
    })
    await new UpdateFixedExpenseInstallmentUseCase(repo, () => NOW).execute(
      EXPENSE_ID,
      3,
      USER_ID,
      { amount: 31000 },
    )
    expect(vi.mocked(repo.updateInstallment).mock.calls[0][3]).toEqual([
      { number: 4, amount: 27333 },
    ])
  })

  it('passes no propagation when estimates are already up to date', async () => {
    const repo = makeRepo({
      findByIdAndUser: vi.fn().mockResolvedValue(energy([month(1, 25000)])),
    })
    await new UpdateFixedExpenseInstallmentUseCase(repo, () => NOW).execute(
      EXPENSE_ID,
      1,
      USER_ID,
      { amount: 25000 },
    )
    expect(vi.mocked(repo.updateInstallment).mock.calls[0][3]).toBeNull()
  })

  it('moves the due date of a variable bill along with its real amount', async () => {
    const repo = makeRepo({
      findByIdAndUser: vi.fn().mockResolvedValue(energy([month(1, 25000), month(2, 25000)])),
    })
    await new UpdateFixedExpenseInstallmentUseCase(repo, () => NOW).execute(
      EXPENSE_ID,
      1,
      USER_ID,
      { amount: 23000, dueDate: '2026-10-14' },
    )
    expect(vi.mocked(repo.updateInstallment).mock.calls[0][2]).toEqual({
      dueDate: '2026-10-14',
      amount: 23000,
      isEstimated: false,
    })
  })

  it('rejects moving the due date of a non-variable expense', async () => {
    const repo = makeRepo({ findByIdAndUser: vi.fn().mockResolvedValue(expense()) })
    await expect(
      new UpdateFixedExpenseInstallmentUseCase(repo, () => NOW).execute(EXPENSE_ID, 2, USER_ID, {
        dueDate: '2026-02-10',
      }),
    ).rejects.toBeInstanceOf(FixedExpenseDueDateChangeNotAllowedError)
    expect(repo.updateInstallment).not.toHaveBeenCalled()
  })

  it('exposes variableAmount on member items', async () => {
    const repo = makeRepo({
      findMemberInstallmentsInRange: vi.fn().mockResolvedValue([
        {
          fixedExpenseId: EXPENSE_ID,
          name: 'Energia',
          kind: 'recurring',
          variableAmount: true,
          installmentsCount: null,
          installment: month(3, 25000),
        },
      ]),
    })
    const items = await new GetMemberFixedExpensesUseCase(repo, () => NOW).execute(
      MEMBER_ID,
      USER_ID,
      {},
    )
    expect(items[0]).toMatchObject({ variableAmount: true, installment: { isEstimated: true } })
  })
})

describe('switching a recurring expense between fixed and variable amount', () => {
  // NOW = 2026-12-01 → current month is December
  const bills = (variableAmount: boolean) =>
    expense({
      name: 'Energia',
      kind: 'recurring',
      variableAmount,
      installmentsCount: null,
      dueDay: 10,
      firstDueDate: '2026-11-10',
      installments: [
        {
          number: 1,
          dueDate: '2026-11-10',
          amount: 23000,
          isEstimated: false,
          paidAt: new Date('2026-11-10T12:00:00Z'),
        },
        { number: 2, dueDate: '2026-12-10', amount: 28000, isEstimated: false, paidAt: null },
        {
          number: 3,
          dueDate: '2027-01-10',
          amount: variableAmount ? 25500 : 28000,
          isEstimated: variableAmount,
          paidAt: null,
        },
        {
          number: 4,
          dueDate: '2027-02-10',
          amount: variableAmount ? 25500 : 28000,
          isEstimated: variableAmount,
          paidAt: null,
        },
      ],
    })
  const run = (repo: IFixedExpensesRepository, data: { variableAmount?: boolean; name?: string }) =>
    new UpdateFixedExpenseUseCase(repo, () => NOW).execute(EXPENSE_ID, USER_ID, data)

  it('fixed → variable estimates the months after the current one', async () => {
    const repo = makeRepo({ findByIdAndUser: vi.fn().mockResolvedValue(bills(false)) })
    await run(repo, { variableAmount: true })

    expect(repo.applyKindSwitch).toHaveBeenCalledWith(EXPENSE_ID, { variableAmount: true }, [
      { number: 3, amount: 25500, isEstimated: true },
      { number: 4, amount: 25500, isEstimated: true },
    ])
    expect(repo.update).not.toHaveBeenCalled()
  })

  it('variable → fixed turns estimates into the latest confirmed amount', async () => {
    const repo = makeRepo({ findByIdAndUser: vi.fn().mockResolvedValue(bills(true)) })
    await run(repo, { variableAmount: false })

    expect(repo.applyKindSwitch).toHaveBeenCalledWith(EXPENSE_ID, { variableAmount: false }, [
      { number: 3, amount: 28000, isEstimated: false },
      { number: 4, amount: 28000, isEstimated: false },
    ])
  })

  it('saves a name edit sent along with the switch in the same call', async () => {
    const repo = makeRepo({ findByIdAndUser: vi.fn().mockResolvedValue(bills(false)) })
    await run(repo, { variableAmount: true, name: 'Luz' })

    expect(vi.mocked(repo.applyKindSwitch).mock.calls[0][1]).toEqual({
      name: 'Luz',
      variableAmount: true,
    })
    expect(repo.update).not.toHaveBeenCalled()
  })

  it('does nothing when the amount mode does not change', async () => {
    const repo = makeRepo({ findByIdAndUser: vi.fn().mockResolvedValue(bills(true)) })
    await run(repo, { variableAmount: true, name: 'Luz' })

    expect(repo.applyKindSwitch).not.toHaveBeenCalled()
    expect(repo.update).toHaveBeenCalledWith(EXPENSE_ID, USER_ID, { name: 'Luz' })
  })

  it('rejects switching an installment expense', async () => {
    const repo = makeRepo({ findByIdAndUser: vi.fn().mockResolvedValue(expense()) })

    await expect(run(repo, { variableAmount: true })).rejects.toBeInstanceOf(
      FixedExpenseKindChangeNotAllowedError,
    )
    expect(repo.applyKindSwitch).not.toHaveBeenCalled()
    expect(repo.update).not.toHaveBeenCalled()
  })
})

describe('GetPendingEstimatesUseCase', () => {
  it('extends recurring months, then lists estimated bills due within 7 days or overdue', async () => {
    const energy = expense({
      name: 'Energia',
      kind: 'recurring',
      variableAmount: true,
      installmentsCount: null,
      dueDay: 5,
      firstDueDate: '2026-11-05',
      installments: [
        { number: 1, dueDate: '2026-11-05', amount: 25000, isEstimated: true, paidAt: null },
        { number: 2, dueDate: '2026-12-05', amount: 25000, isEstimated: true, paidAt: null },
        { number: 3, dueDate: '2027-01-05', amount: 25000, isEstimated: true, paidAt: null },
      ],
    })
    const repo = makeRepo({ findAllByUser: vi.fn().mockResolvedValue([energy, expense()]) })
    const items = await new GetPendingEstimatesUseCase(repo, () => NOW).execute(USER_ID)

    expect(repo.extendRecurring).toHaveBeenCalledWith(USER_ID, '2027-12-31')
    expect(repo.findAllByUser).toHaveBeenCalledWith(USER_ID)
    expect(items).toEqual([
      {
        fixedExpenseId: EXPENSE_ID,
        name: 'Energia',
        number: 1,
        dueDate: '2026-11-05',
        amount: 25000,
        isOverdue: true,
      },
      {
        fixedExpenseId: EXPENSE_ID,
        name: 'Energia',
        number: 2,
        dueDate: '2026-12-05',
        amount: 25000,
        isOverdue: false,
      },
    ])
  })
})
