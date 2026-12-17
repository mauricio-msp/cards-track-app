// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Logo } from './logo'

describe('Logo', () => {
  it('renders the decorative mark next to the "acerto.app" wordmark', () => {
    const { container } = render(<Logo />)

    expect(container).toHaveTextContent('acerto.app')
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('sizes the mark according to the size prop', () => {
    const { container } = render(<Logo size="sm" />)

    expect(container.querySelector('svg')).toHaveClass('size-6')
  })
})
