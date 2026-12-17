// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { SERVER_RETRY_SECONDS, ServerUnavailableScreen } from './server-unavailable-screen'

describe('ServerUnavailableScreen', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('tells the user the server is starting and counts down to the next attempt', () => {
    render(<ServerUnavailableScreen onRetry={vi.fn()} />)

    expect(screen.getByRole('status')).toHaveTextContent('Estamos acordando o servidor')
    expect(screen.getByText(`Nova tentativa em ${SERVER_RETRY_SECONDS}s`)).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(screen.getByText(`Nova tentativa em ${SERVER_RETRY_SECONDS - 1}s`)).toBeInTheDocument()
  })

  it('retries on its own when the countdown ends, then restarts it', async () => {
    const onRetry = vi.fn()
    render(<ServerUnavailableScreen onRetry={onRetry} />)

    // One second per act: each tick schedules the next one after React re-renders.
    for (let second = 0; second < SERVER_RETRY_SECONDS; second++) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000)
      })
    }

    expect(onRetry).toHaveBeenCalledTimes(1)
    expect(screen.getByText(`Nova tentativa em ${SERVER_RETRY_SECONDS}s`)).toBeInTheDocument()
  })

  it('retries right away on "Tentar agora"', async () => {
    const onRetry = vi.fn()
    render(<ServerUnavailableScreen onRetry={onRetry} />)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Tentar agora' }))
    })

    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})
