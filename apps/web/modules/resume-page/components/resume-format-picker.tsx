import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { RESUME_FORMATS } from '../constants'
import type { ResumeFormat } from '../types'

export function ResumeFormatPicker({
  value,
  onChange
}: {
  value: ResumeFormat
  onChange: (format: ResumeFormat) => void
}) {
  return (
    <RadioGroup
      aria-label="Resume format"
      value={value}
      onValueChange={(next) => {
        const format = RESUME_FORMATS.find((option) => option.value === next)
        if (format) onChange(format.value)
      }}
      className="gap-3"
    >
      {RESUME_FORMATS.map((option) => (
        <label
          key={option.value}
          htmlFor={`resume-format-${option.value}`}
          className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-4 transition-colors hover:border-foreground/30 has-data-[state=checked]:border-primary has-data-[state=checked]:bg-accent"
        >
          <RadioGroupItem
            id={`resume-format-${option.value}`}
            value={option.value}
            aria-describedby={`resume-format-${option.value}-description`}
            className="mt-px"
          />
          <span className="min-w-0">
            <span className="block text-sm font-medium text-foreground">{option.label}</span>
            <span
              id={`resume-format-${option.value}-description`}
              className="mt-0.5 block text-xs text-muted-foreground"
            >
              {option.description}
            </span>
          </span>
        </label>
      ))}
    </RadioGroup>
  )
}
