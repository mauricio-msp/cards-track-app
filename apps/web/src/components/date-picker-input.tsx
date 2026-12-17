import { CalendarDays } from 'lucide-react'
import { type ComponentProps, useState } from 'react'
import type { Matcher } from 'react-day-picker'
import { ptBR } from 'react-day-picker/locale'

import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { calendarNavRange } from '@/lib/calendar'
import { cn } from '@/lib/utils'

/** shadcn date picker (Popover + Calendar, pt-BR) used instead of the native `type="date"` input. */
export function DatePickerInput({
  value,
  onChange,
  placeholder = 'Selecione a data',
  disabledDays,
  defaultMonth,
  className,
  ...buttonProps
}: {
  value: Date | undefined
  onChange: (date: Date | undefined) => void
  placeholder?: string
  /** Days that cannot be picked (react-day-picker matcher) */
  disabledDays?: Matcher | Matcher[]
  /** Month shown when there is no value */
  defaultMonth?: Date
} & Omit<ComponentProps<typeof Button>, 'value' | 'onChange' | 'children'>) {
  const [open, setOpen] = useState(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            className={cn(
              'w-full justify-start gap-2 px-3 font-normal',
              !value && 'text-muted-foreground',
              className,
            )}
            {...buttonProps}
          />
        }
      >
        <CalendarDays className="size-4" aria-hidden="true" />
        <span className="truncate">{value ? value.toLocaleDateString('pt-BR') : placeholder}</span>
      </PopoverTrigger>
      <PopoverContent className="w-auto overflow-hidden p-0" align="start">
        <Calendar
          mode="single"
          locale={ptBR}
          selected={value}
          defaultMonth={value ?? defaultMonth}
          captionLayout="dropdown"
          {...calendarNavRange()}
          disabled={disabledDays}
          onSelect={date => {
            onChange(date)
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
