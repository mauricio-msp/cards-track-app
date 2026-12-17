import { ChartLineIcon } from '@/components/icons/animated/chart-line'
import { LayoutGridIcon } from '@/components/icons/animated/layout-grid'
import { ReceiptTextIcon } from '@/components/icons/animated/receipt-text'
import { SlidersHorizontalIcon } from '@/components/icons/animated/sliders-horizontal'
import type { AnimatedIcon } from '@/components/icons/loop-icon'

export type NavItem = {
  url: string
  name: string
  icon: AnimatedIcon
}

/** Top-level pages. Each page header reuses the icon its menu entry shows. */
export const NAV_ITEMS = {
  dashboard: { url: '/dashboard', name: 'Painel', icon: LayoutGridIcon },
  fixedExpenses: { url: '/fixed-expenses', name: 'Despesas fixas', icon: ReceiptTextIcon },
  projection: { url: '/projection', name: 'Projeção', icon: ChartLineIcon },
  settings: { url: '/settings', name: 'Configurações', icon: SlidersHorizontalIcon },
} satisfies Record<string, NavItem>
