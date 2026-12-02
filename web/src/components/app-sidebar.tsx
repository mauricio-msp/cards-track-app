import { QueryErrorResetBoundary } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'

import {
  ChartNoAxesCombined,
  Command,
  HandCoins,
  LayoutDashboard,
  ReceiptText,
  Settings2,
} from 'lucide-react'
import { type ComponentProps, Suspense } from 'react'
import { ErrorBoundary } from 'react-error-boundary'

import { CardsNav, MembersNav, MenuNav, UserNav } from '@/components/navigates'
import { CardsNavError, MembersNavError } from '@/components/navigates/error'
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

const data = {
  navMenu: [
    {
      url: '/dashboard',
      name: 'Dashboard',
      icon: LayoutDashboard,
    },
    {
      url: '/coverages',
      name: 'Coberturas',
      icon: HandCoins,
    },
    {
      url: '/fixed-expenses',
      name: 'Despesas fixas',
      icon: ReceiptText,
    },
    {
      url: '/projection',
      name: 'Projeção',
      icon: ChartNoAxesCombined,
    },
    {
      url: '/settings',
      name: 'Configurações',
      icon: Settings2,
    },
  ],
}

export function AppSidebar({ ...props }: ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar variant="inset" collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link to="/dashboard" />}>
              <div className="bg-sidebar-primary text-sidebar-primary-foreground flex aspect-square size-8 items-center justify-center rounded-lg">
                <Command className="size-4" />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">Cards.Track Inc</span>
                <span className="truncate text-xs text-muted-foreground">Application</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="divide-y">
        <MenuNav items={data.navMenu} />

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
