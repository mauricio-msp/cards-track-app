// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { LogoMark } from './logo-mark'

describe('LogoMark', () => {
  it('is decorative when rendered without a title', () => {
    const { container } = render(<LogoMark />)
    const svg = container.querySelector('svg')

    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('exposes an accessible image when given a title', () => {
    render(<LogoMark title="acerto.app" />)

    expect(screen.getByRole('img', { name: 'acerto.app' })).toBeInTheDocument()
  })

  it('keeps gradient ids unique and self-referenced across instances', () => {
    const { container } = render(
      <>
        <LogoMark />
        <LogoMark />
      </>,
    )
    const svgs = [...container.querySelectorAll('svg')]
    const idsPerSvg = svgs.map(svg => [...svg.querySelectorAll('[id]')].map(el => el.id))

    expect(idsPerSvg[0].length).toBeGreaterThan(0)
    expect(idsPerSvg[0].filter(id => idsPerSvg[1].includes(id))).toEqual([])

    for (const [index, svg] of svgs.entries()) {
      const refs = [...svg.querySelectorAll('[fill^="url(#"]')].map(el =>
        el.getAttribute('fill')!.slice(5, -1),
      )
      expect(refs.length).toBeGreaterThan(0)
      for (const ref of refs) expect(idsPerSvg[index]).toContain(ref)
    }
  })
})
