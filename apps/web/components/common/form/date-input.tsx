import type { ComponentProps } from 'react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

const INPUT_TYPE_BY_MODE = {
  date: 'date',
  month: 'month',
  dateTime: 'datetime-local'
} as const

// The browser's own date control, so phones get their native picker. Values are the HTML
// formats: YYYY-MM-DD, YYYY-MM or YYYY-MM-DDTHH:mm. The picker icon is pinned to the right edge
// because mobile Chrome otherwise leaves it right after the text.
export function DateInput({
  mode = 'date',
  className,
  ...inputProps
}: { mode?: keyof typeof INPUT_TYPE_BY_MODE } & Omit<ComponentProps<typeof Input>, 'type'>) {
  return (
    <Input
      {...inputProps}
      type={INPUT_TYPE_BY_MODE[mode]}
      className={cn(
        'relative [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-y-0 [&::-webkit-calendar-picker-indicator]:right-3.5 [&::-webkit-calendar-picker-indicator]:my-auto',
        className
      )}
    />
  )
}
