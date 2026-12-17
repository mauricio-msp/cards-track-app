import { createFileRoute, Link, Outlet, redirect } from '@tanstack/react-router'

import { Logo } from '@/components/brand/logo'
import { MspBadge } from '@/components/brand/msp-badge'
import { ModeToggle } from '@/components/mode-toggle'
import { FieldDescription } from '@/components/ui/field'
import { AuthShowcase } from '@/features/auth/components/showcase/auth-showcase'
import { authClient } from '@/lib/auth-client'

const AUTHOR_URL = 'https://github.com/mauricio-msp'

export const Route = createFileRoute('/_auth')({
  beforeLoad: async () => {
    const { data: session } = await authClient.getSession()

    if (session) {
      throw redirect({
        to: '/dashboard',
      })
    }
  },
  component: RouteComponent,
})

function RouteComponent() {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <AuthShowcase className="hidden lg:flex" />

      <div className="relative flex flex-col gap-4 p-6 auth-surface md:p-10">
        <div className="flex justify-center md:justify-start lg:hidden">
          <Link
            to="/"
            aria-label="acerto.app - página inicial"
            className="group/logo rounded-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <Logo />
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-sm space-y-6">
            <Outlet />

            <FieldDescription className="px-6 text-center">
              Ao continuar, você concorda com os Termos de Uso e a Política de Privacidade.
            </FieldDescription>
          </div>
        </div>

        <footer className="flex flex-col-reverse items-center gap-3 md:min-h-9 md:flex-row md:justify-between">
          <ModeToggle className="mx-0" />
          <MspBadge href={AUTHOR_URL} />
        </footer>
      </div>
    </div>
  )
}
