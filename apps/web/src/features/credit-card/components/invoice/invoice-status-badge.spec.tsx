// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { InvoiceStatusBadge, InvoiceStatusIcon } from './invoice-status-badge'

describe('InvoiceStatusBadge', () => {
  it.each([
    ['open', 'Aberta'],
    ['closed', 'Fechada'],
    ['paid', 'Paga'],
  ] as const)('shows the %s status as text, not only color', (status, label) => {
    render(<InvoiceStatusBadge status={status} />)
    const badge = screen.getByText(label)
    expect(badge).toBeVisible()
    expect(badge.closest('[data-slot="badge"]')).toHaveTextContent(`Fatura ${label}`)
  })
})

describe('InvoiceStatusIcon', () => {
  it('exposes the status to assistive tech even when only the icon is visible', () => {
    render(<InvoiceStatusIcon status="closed" />)
    expect(screen.getByText('Fatura fechada')).toHaveClass('sr-only')
    expect(screen.getByTitle('Fatura fechada')).toBeInTheDocument()
  })
})
