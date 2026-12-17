import type { LucideIcon } from 'lucide-react'
import { CalendarClock, ChartPie, TrendingUp, Users } from 'lucide-react'

export type ShowcaseFeature = {
  icon: LucideIcon
  title: string
  description: string
  /** Icon tint - brand primary, tuned for both themes via the theme tokens. */
  iconClassName: string
}

/** Only the features the product keeps: card spending, members, fixed expenses and projection. */
export const showcaseFeatures: ShowcaseFeature[] = [
  {
    icon: ChartPie,
    title: 'Acompanhe seus gastos',
    description: 'Monitore o total de gastos de cada cartão',
    iconClassName: 'text-primary',
  },
  {
    icon: Users,
    title: 'Membros com dívidas',
    description: 'Veja quem deve valores no seu cartão',
    iconClassName: 'text-primary',
  },
  {
    icon: CalendarClock,
    title: 'Contas a vencer',
    description: 'Fique à frente das próximas contas fixas',
    iconClassName: 'text-primary',
  },
  {
    icon: TrendingUp,
    title: 'Projeção de saldo',
    description: 'Saiba como o mês fecha antes dele começar',
    iconClassName: 'text-primary',
  },
]
