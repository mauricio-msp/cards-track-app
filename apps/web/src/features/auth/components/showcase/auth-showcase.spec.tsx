// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { AuthShowcase } from './auth-showcase'

describe('AuthShowcase', () => {
  it('is a named complementary landmark', () => {
    render(<AuthShowcase />)

    expect(screen.getByRole('complementary', { name: 'Sobre o acerto.app' })).toBeInTheDocument()
  })

  it('presents the headline and the pitch', () => {
    render(<AuthShowcase />)

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      'Seus cartões, finalmente sob controle.',
    )
    expect(
      screen.getByText(
        'Acompanhe gastos, divida despesas com quem compartilha o cartão e nunca mais esqueça uma fatura.',
      ),
    ).toBeInTheDocument()
  })

  it('lists exactly the four features kept in the product', () => {
    render(<AuthShowcase />)

    const items = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(items.map(item => within(item).getByRole('heading', { level: 3 }).textContent)).toEqual([
      'Acompanhe seus gastos',
      'Membros com dívidas',
      'Contas a vencer',
      'Projeção de saldo',
    ])
    for (const item of items) {
      expect(item.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    }
  })

  it('shows the current year in the footer and no raster image', () => {
    const { container } = render(<AuthShowcase />)

    expect(screen.getByText(`© ${new Date().getFullYear()} acerto.app`)).toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull()
  })

  it('renders the legal notes as plain text until those pages exist', () => {
    render(<AuthShowcase />)

    expect(screen.getByText('Termos')).toBeInTheDocument()
    expect(screen.getByText('Privacidade')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /termos|privacidade/i })).toBeNull()
  })
})
