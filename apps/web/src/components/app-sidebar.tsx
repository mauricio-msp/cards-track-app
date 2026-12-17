import { QueryErrorResetBoundary } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { type ComponentProps, Suspense } from 'react'
import { ErrorBoundary } from 'react-error-boundary'

import { LogoMark } from '@/components/brand/logo-mark'
import { CardsNav, MembersNav, MenuNav, UserNav } from '@/components/navigates'
import { CardsNavError, MembersNavError } from '@/components/navigates/error'
import { NAV_ITEMS } from '@/components/navigates/nav-items'
import { CardsNavSkeleton, MembersNavSkeleton } from '@/components/navigates/skeleton'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'

const MENU_ITEMS = Object.values(NAV_ITEMS)

export function AppSidebar({ ...props }: ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar variant="inset" collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" className="group/logo" render={<Link to="/dashboard" />}>
              <LogoMark className="size-10! group-data-[collapsible=icon]:size-8!" />
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold tracking-tight">
                  acerto<span className="text-muted-foreground">.app</span>
                </span>
                <span className="truncate text-xs text-muted-foreground">Controle de cartões</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="divide-y">
        <MenuNav items={MENU_ITEMS} />

        <QueryErrorResetBoundary>
          {({ reset }) => (
            <ErrorBoundary
              onReset={reset}
              fallbackRender={props => <CardsNavError title="Meus cartões" {...props} />}
            >
              <Suspense fallback={<CardsNavSkeleton />}>
                <CardsNav />
              </Suspense>
            </ErrorBoundary>
          )}
        </QueryErrorResetBoundary>

        <QueryErrorResetBoundary>
          {({ reset }) => (
            <ErrorBoundary
              onReset={reset}
              fallbackRender={props => <MembersNavError title="Membros" {...props} />}
            >
              <Suspense fallback={<MembersNavSkeleton />}>
                <MembersNav />
              </Suspense>
            </ErrorBoundary>
          )}
        </QueryErrorResetBoundary>
      </SidebarContent>

      <SidebarFooter>
        <UserNav />
      </SidebarFooter>
    </Sidebar>
  )
}
