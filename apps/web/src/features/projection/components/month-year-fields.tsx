import { Field, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { MONTH_ITEMS, MONTHS } from '@/helpers/months'

const currentYear = new Date().getFullYear()
const YEARS = Array.from({ length: 6 }, (_, i) => currentYear - 1 + i)

/** Month (0-based) + year pickers shared by the income dialogs. */
export function MonthYearFields({
  idPrefix,
  label,
  month,
  year,
  disabled,
  onChange,
}: {
  idPrefix: string
  label: string
  month: number
  year: number
  disabled?: boolean
  onChange: (next: { month: number; year: number }) => void
}) {
  return (
    <Field className="gap-1">
      <FieldLabel id={`${idPrefix}-label`}>{label}</FieldLabel>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <Select
          items={MONTH_ITEMS}
          disabled={disabled}
          value={String(month)}
          onValueChange={value => value !== null && onChange({ month: Number(value), year })}
        >
          <SelectTrigger aria-labelledby={`${idPrefix}-label`} aria-label={`${label}: mês`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            <SelectGroup>
              {MONTHS.map((name, index) => (
                <SelectItem key={name} value={String(index)}>
                  {name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Select
          disabled={disabled}
          value={String(year)}
          onValueChange={value => value !== null && onChange({ month, year: Number(value) })}
        >
          <SelectTrigger className="w-24" aria-label={`${label}: ano`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            <SelectGroup>
              {YEARS.map(y => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
    </Field>
  )
}
