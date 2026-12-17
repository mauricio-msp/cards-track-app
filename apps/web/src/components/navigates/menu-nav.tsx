import { LoopIcon } from '@/components/icons/loop-icon'
import type { NavItem } from '@/components/navigates/nav-items'
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'

export function MenuNav({ items }: { items: NavItem[] }) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel>Menu</SidebarGroupLabel>
      <SidebarMenu>
        {items.map(item => (
          <SidebarMenuItem key={item.name}>
            <SidebarMenuButton
              data-icon-trigger
              // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- the anchor receives the button children via render
              render={<a href={item.url} />}
            >
              <LoopIcon icon={item.icon} className="text-primary" />
              <span>{item.name}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  )
}
