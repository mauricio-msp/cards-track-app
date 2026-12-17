// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ModeToggle } from './mode-toggle'
import { ThemeProvider } from './providers/theme-provider'

const STORAGE_KEY = 'mode-toggle-spec'

function renderToggle() {
  return render(
    <ThemeProvider defaultTheme="light" storageKey={STORAGE_KEY}>
      <ModeToggle />
    </ThemeProvider>,
  )
}

describe('ModeToggle', () => {
  beforeEach(() => {
    localStorage.removeItem(STORAGE_KEY)
    // jsdom has no matchMedia; the "system" theme queries it.
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false }) as MediaQueryList),
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('names each theme button for assistive technology', () => {
    renderToggle()

    expect(screen.getByRole('group', { name: 'Tema' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tema claro' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tema escuro' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tema do sistema' })).toBeInTheDocument()
  })

  it('marks only the active theme as pressed', async () => {
    const user = userEvent.setup()
    renderToggle()

    expect(screen.getByRole('button', { name: 'Tema claro' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Tema escuro' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )

    await user.click(screen.getByRole('button', { name: 'Tema escuro' }))

    expect(screen.getByRole('button', { name: 'Tema escuro' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Tema claro' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('switches to the system theme', async () => {
    const user = userEvent.setup()
    renderToggle()

    await user.click(screen.getByRole('button', { name: 'Tema do sistema' }))

    expect(screen.getByRole('button', { name: 'Tema do sistema' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(localStorage.getItem(STORAGE_KEY)).toBe('system')
  })
})
