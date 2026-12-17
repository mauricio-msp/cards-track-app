// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { syncSubscriptions } from '@/features/subscriptions/api/sync-subscriptions'
import { SYNC_AFFECTED_KEYS } from '@/features/subscriptions/hooks/use-sync-subscriptions'

import { SubscriptionsSync } from './subscriptions-sync'

vi.mock('@/features/subscriptions/api/sync-subscriptions', () => ({
  syncSubscriptions: vi.fn(),
}))

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const invalidate = vi.spyOn(client, 'invalidateQueries')
  const ui = (
    <StrictMode>
      <QueryClientProvider client={client}>
        <SubscriptionsSync />
        <p>conteúdo do app</p>
      </QueryClientProvider>
    </StrictMode>
  )
  const view = render(ui)
  return { client, invalidate, rerender: () => view.rerender(ui) }
}

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('SubscriptionsSync', () => {
  it('syncs once per mount, even under StrictMode and re-renders', async () => {
    vi.mocked(syncSubscriptions).mockResolvedValue({ created: 0, failed: 0 })

    const { rerender } = setup()
    rerender()
    rerender()

    await waitFor(() => expect(syncSubscriptions).toHaveBeenCalled())
    expect(syncSubscriptions).toHaveBeenCalledTimes(1)
  })

  it('refreshes cards, invoices, projection and subscriptions when charges were created', async () => {
    vi.mocked(syncSubscriptions).mockResolvedValue({ created: 2, failed: 0 })

    const { invalidate } = setup()

    await waitFor(() => expect(invalidate).toHaveBeenCalledTimes(SYNC_AFFECTED_KEYS.length))
    const keys = invalidate.mock.calls.map(([filters]) => filters?.queryKey)
    expect(keys).toEqual(expect.arrayContaining([['cards'], ['projection'], ['subscriptions']]))
  })

  it('leaves the cache alone when nothing was created', async () => {
    vi.mocked(syncSubscriptions).mockResolvedValue({ created: 0, failed: 1 })

    const { client, invalidate } = setup()

    await waitFor(() => expect(syncSubscriptions).toHaveBeenCalled())
    // The mutation stays pending until onSuccess has run.
    await waitFor(() => expect(client.isMutating()).toBe(0))
    expect(invalidate).not.toHaveBeenCalled()
  })

  it('logs a failure without breaking the page', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const error = new Error('Falha ao gerar cobranças de assinaturas')
    vi.mocked(syncSubscriptions).mockRejectedValue(error)

    const { invalidate } = setup()

    await waitFor(() =>
      expect(consoleError).toHaveBeenCalledWith('Falha ao gerar cobranças de assinaturas', error),
    )
    expect(screen.getByText('conteúdo do app')).toBeInTheDocument()
    expect(invalidate).not.toHaveBeenCalled()
  })
})
