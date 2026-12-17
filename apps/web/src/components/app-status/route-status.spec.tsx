// @vitest-environment jsdom
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { NotFoundScreen } from './not-found-screen'
import { RouteError } from './route-error'

/** Same defaults as `main.tsx`, on a tiny route tree. */
function renderAt(path: string, beforeLoad?: () => void) {
  const rootRoute = createRootRoute({ component: Outlet })
  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/',
    component: () => <p>início</p>,
  })
  const brokenRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/broken',
    beforeLoad,
    component: () => <p>ok</p>,
  })
  const router = createRouter({
    routeTree: rootRoute.addChildren([indexRoute, brokenRoute]),
    history: createMemoryHistory({ initialEntries: [path] }),
    defaultErrorComponent: RouteError,
    defaultNotFoundComponent: NotFoundScreen,
  })
  return render(<RouterProvider router={router} />)
}

describe('router status screens', () => {
  it('shows the 404 page for an unknown URL, with a way back home', async () => {
    renderAt('/does-not-exist')

    expect(await screen.findByText('Página não encontrada')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ir para o início' })).toHaveAttribute('href', '/')
  })

  it('shows the "server starting" screen when the API cannot be reached', async () => {
    renderAt('/broken', () => {
      throw new TypeError('Failed to fetch')
    })

    expect(await screen.findByText('Estamos acordando o servidor')).toBeInTheDocument()
    expect(screen.queryByText('Failed to fetch')).toBeNull()
  })

  it('shows the generic error screen for any other failure', async () => {
    renderAt('/broken', () => {
      throw new Error('boom')
    })

    expect(await screen.findByRole('alert')).toHaveTextContent('Não conseguimos abrir esta página')
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument()
  })
})
