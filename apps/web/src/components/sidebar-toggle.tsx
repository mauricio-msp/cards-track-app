import { PanelLeftCloseIcon } from '@/components/icons/animated/panel-left-close'
import { PanelLeftOpenIcon } from '@/components/icons/animated/panel-left-open'
import { LoopIcon } from '@/components/icons/loop-icon'
import { Button } from '@/components/ui/button'
import { useSidebar } from '@/components/ui/sidebar'
import { cn } from '@/lib/utils'

/** SidebarTrigger with an animated icon that shows what a click will do. */
export function SidebarToggle({ className }: { className?: string }) {
  const { toggleSidebar, open, openMobile, isMobile } = useSidebar()
  const isOpen = isMobile ? openMobile : open
  const label = isOpen ? 'Recolher menu' : 'Expandir menu'

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      data-sidebar="trigger"
      data-icon-trigger
      aria-label={label}
      title={label}
      onClick={toggleSidebar}
      className={cn(className)}
    >
      {isOpen ? (
        <LoopIcon key="close" icon={PanelLeftCloseIcon} period={1000} />
      ) : (
        <LoopIcon key="open" icon={PanelLeftOpenIcon} period={1000} />
      )}
    </Button>
  )
}
