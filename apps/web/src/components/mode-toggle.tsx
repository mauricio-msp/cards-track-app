import { MonitorCheckIcon } from '@/components/icons/animated/monitor-check'
import { MoonIcon } from '@/components/icons/animated/moon'
import { SunIcon } from '@/components/icons/animated/sun'
import { LoopIcon } from '@/components/icons/loop-icon'
import { useTheme } from '@/components/providers/theme-provider'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const themeOptions = [
  { value: 'light', label: 'Tema claro', icon: SunIcon },
  { value: 'dark', label: 'Tema escuro', icon: MoonIcon },
  { value: 'system', label: 'Tema do sistema', icon: MonitorCheckIcon },
] as const

export function ModeToggle({ className, ...props }: React.ComponentProps<'div'>) {
  const { theme, setTheme } = useTheme()

  return (
    <div
      role="group"
      aria-label="Tema"
      className={cn(
        'mx-auto flex w-fit items-center justify-around gap-2.5 rounded-full border p-0.5',
        className,
      )}
      {...props}
    >
      {themeOptions.map(({ value, label, icon }) => (
        <Button
          key={value}
          variant="ghost"
          size="icon-xs"
          aria-label={label}
          data-icon-trigger
          aria-pressed={theme === value}
          className="cursor-pointer rounded-full hover:bg-input! aria-pressed:border aria-pressed:bg-input"
          onClick={() => setTheme(value)}
        >
          <LoopIcon icon={icon} className="text-foreground" />
        </Button>
      ))}
    </div>
  )
}
