// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { CashEvent, Flow, ProjectionMonth } from '@/features/projection/api/schemas'

import { MonthDetailSheet } from './month-detail-sheet'

const event = (overrides: Partial<CashEvent>): CashEvent => ({
  id: 'e',
  date: '2027-01-05',
  type: 'fixed',
  label: 'Contas',
  amount: 0,
  ...overrides,
})

const salary = {
  gross: 400000,
  inss: 0,
  irrf: 0,
  deductions: 0,
  net: 400000,
  workedDays: 30,
  payDate: '2027-01-29',
}

// Acceptance case: 500 in the account, 1.700 of bills on day 5, salary of 4.000 on 29/01
const month = (flow: Partial<Flow> = {}): ProjectionMonth => {
  const withExtras: Flow = {
    openingBalance: 50000,
    receipts: [
      event({ id: 's', date: '2027-01-29', type: 'salary', label: 'Salário', amount: 400000 }),
    ],
    receiptsTotal: 400000,
    result: 230000,
    closingBalance: 400000,
    lowestBalance: 0,
    lowestBalanceDate: '2027-01-05',
    reserveOpening: 500000,
    reserveClosing: 380000,
    reserveUsed: 120000,
    reserveWithdrawals: [{ eventId: 'f1', date: '2027-01-05', amount: 120000 }],
    reserveDepletedOn: null,
    reserveDeposit: null,
    reserveRetained: null,
    reserveYield: 0,
    ...flow,
  }
  return {
    month: 0,
    year: 2027,
    bills: [event({ id: 'f1', amount: 170000 })],
    billsTotal: 170000,
    hasEstimated: false,
    salary,
    salaryWithoutExtras: salary,
    withExtras,
    withoutExtras: withExtras,
  }
}

const renderSheet = (m: ProjectionMonth) =>
  render(<MonthDetailSheet month={m} scenario="with" onOpenChange={vi.fn()} />)

describe('MonthDetailSheet - emergency reserve', () => {
  it('shows the withdrawal on the bill and the account at zero', async () => {
    renderSheet(month())
    expect(await screen.findByText(/1\.200,00 saiu da reserva/)).toBeInTheDocument()
    const bill = screen.getByText(/saiu da reserva/).closest('li') as HTMLElement
    expect(bill).toHaveTextContent(/saldo R\$\s0,00/)
    expect(screen.queryByText(/sem cobertura/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Falta descoberta/)).not.toBeInTheDocument()
  })

  it('shows the month totals of the reserve in the footer', async () => {
    renderSheet(month())
    expect((await screen.findByText('Da reserva no mês')).parentElement).toHaveTextContent(
      /1\.200,00/,
    )
    expect(screen.getByText('Reserva no fim do mês').parentElement).toHaveTextContent(/3\.800,00/)
  })

  it('omits the reserve balance when it is not tracked', async () => {
    renderSheet(month({ reserveOpening: null, reserveClosing: null }))
    expect(await screen.findByText('Da reserva no mês')).toBeInTheDocument()
    expect(screen.queryByText('Reserva no fim do mês')).not.toBeInTheDocument()
  })

  it('shows what the reserve could not cover', async () => {
    renderSheet(
      month({
        reserveOpening: 30000,
        reserveClosing: 0,
        reserveUsed: 30000,
        reserveWithdrawals: [{ eventId: 'f1', date: '2027-01-05', amount: 30000 }],
        reserveDepletedOn: '2027-01-05',
        lowestBalance: -90000,
        closingBalance: 310000,
      }),
    )
    expect(await screen.findByText(/900,00 sem cobertura/)).toBeInTheDocument()
    expect(screen.getByRole('note')).toHaveTextContent('Falta descoberta em 05/01/2027')
  })

  it('explains a shortfall carried from the previous month', async () => {
    renderSheet(
      month({
        openingBalance: -20000,
        reserveOpening: 0,
        reserveClosing: 0,
        reserveUsed: 0,
        reserveWithdrawals: [],
        lowestBalance: -190000,
        lowestBalanceDate: null,
        closingBalance: 210000,
      }),
    )
    expect(await screen.findByRole('note')).toHaveTextContent(
      'Falta descoberta desde o mês anterior',
    )
  })
})

describe('MonthDetailSheet - surplus to the reserve and yield (PRD sobra-salario-reserva-rendimento)', () => {
  // December acceptance case: 2.000 at the start, 1.200 bill on day 10, 800 to the reserve and
  // salary of 4.000 on day 30, yield 58,21 on day 31
  const december = (flow: Partial<Flow> = {}): ProjectionMonth => {
    const base = month({
      openingBalance: 200000,
      receipts: [
        event({ id: 's', date: '2026-12-30', type: 'salary', label: 'Salário', amount: 400000 }),
      ],
      receiptsTotal: 400000,
      result: 280000,
      closingBalance: 400000,
      lowestBalance: 80000,
      lowestBalanceDate: '2026-12-10',
      reserveOpening: 500000,
      reserveClosing: 585821,
      reserveUsed: 0,
      reserveWithdrawals: [],
      reserveDeposit: { date: '2026-12-30', amount: 80000 },
      reserveYield: 5821,
      ...flow,
    })
    return {
      ...base,
      month: 11,
      year: 2026,
      bills: [event({ id: 'b1', date: '2026-12-10', amount: 120000 })],
      billsTotal: 120000,
    }
  }

  it('lists the deposit before the salary and the yield on the last day', async () => {
    renderSheet(december())
    await screen.findByText(/foi pra reserva/)
    const rows = screen.getAllByRole('listitem').map(li => li.textContent ?? '')
    expect(rows).toHaveLength(4)
    expect(rows[0]).toMatch(/^10\/12/)
    expect(rows[1]).toMatch(/^30\/12.*800,00 foi pra reserva.*saldo R\$\s0,00/)
    expect(rows[2]).toMatch(/^30\/12.*Salário/)
    expect(rows[3]).toMatch(/^31\/12.*Rendimento da reserva.*58,21/)
  })

  it('shows sent, yield and reserve of the month in the footer', async () => {
    renderSheet(december())
    expect((await screen.findByText('Pra reserva no mês')).parentElement).toHaveTextContent(
      /800,00/,
    )
    expect(screen.getByText('Rendimento no mês').parentElement).toHaveTextContent(/58,21/)
    expect(screen.getByText('Reserva no fim do mês').parentElement).toHaveTextContent(/5\.858,21/)
  })

  it('shows "-" when nothing was sent, and no yield row without a tracked reserve', async () => {
    renderSheet(
      december({
        reserveDeposit: null,
        reserveYield: 0,
        reserveOpening: null,
        reserveClosing: null,
      }),
    )
    expect((await screen.findByText('Pra reserva no mês')).nextElementSibling).toHaveTextContent(
      /^-$/,
    )
    expect(screen.queryByText('Rendimento no mês')).not.toBeInTheDocument()
    expect(screen.queryByText(/foi pra reserva/)).not.toBeInTheDocument()
    expect(screen.queryByText('Rendimento da reserva')).not.toBeInTheDocument()
  })

  describe('what stayed in the account (PRD reserva-sobra-sem-uso)', () => {
    it('says how much was sent and how much stayed for the next month', async () => {
      renderSheet(
        december({
          reserveDeposit: { date: '2026-12-30', amount: 50000 },
          reserveRetained: { date: '2026-12-30', amount: 30000, shortfallDate: '2027-01-10' },
        }),
      )
      const item = (await screen.findByText(/foi pra reserva/)).closest('li') as HTMLElement
      expect(item).toHaveTextContent(
        /500,00 foi pra reserva - R\$\s300,00 ficou na conta pra cobrir janeiro/,
      )
      expect(item).toHaveTextContent(/saldo R\$\s300,00/)
      expect(screen.getByText('Ficou na conta no mês').parentElement).toHaveTextContent(/300,00/)
    })

    it('says it explicitly when everything stayed in the account', async () => {
      renderSheet(
        december({
          reserveDeposit: null,
          reserveRetained: { date: '2026-12-30', amount: 80000, shortfallDate: '2027-01-10' },
        }),
      )
      const item = (await screen.findByText(/ficou na conta/)).closest('li') as HTMLElement
      expect(item).toHaveTextContent(
        /800,00 ficou na conta pra cobrir janeiro - nada foi pra reserva/,
      )
      expect(item).toHaveTextContent(/saldo R\$\s800,00/)
    })

    it('shows "-" in the footer when nothing stayed in the account', async () => {
      renderSheet(december())
      expect(
        (await screen.findByText('Ficou na conta no mês')).nextElementSibling,
      ).toHaveTextContent(/^-$/)
    })
  })
})
