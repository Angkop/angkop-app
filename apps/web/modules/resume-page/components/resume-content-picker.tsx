import { useId } from 'react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Heading } from '@/components/common/typography'
import type { ResumeOption, ResumeOptionGroup } from '../lib/resume-selection'

function OptionRow({
  option,
  isIncluded,
  onToggle
}: {
  option: ResumeOption
  isIncluded: boolean
  onToggle: (isIncluded: boolean) => void
}) {
  const id = useId()
  return (
    <li>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-3 py-1.5">
        <Checkbox id={id} checked={isIncluded} onCheckedChange={(checked) => onToggle(checked === true)} />
        <span className="min-w-0">
          <span className="block text-sm break-words text-foreground">{option.label}</span>
          {option.detail ? (
            <span className="line-clamp-2 text-xs break-words text-muted-foreground">{option.detail}</span>
          ) : null}
        </span>
      </label>
    </li>
  )
}

export function ResumeContentPicker({
  groups,
  excluded,
  onToggle,
  onReset
}: {
  groups: ResumeOptionGroup[]
  excluded: ReadonlySet<string>
  onToggle: (ids: string[], isIncluded: boolean) => void
  onReset: () => void
}) {
  const hasExclusions = groups.some((group) => group.options.some((option) => excluded.has(option.id)))

  return (
    <section aria-label="What to include">
      <div className="flex min-h-8 items-center justify-between gap-2">
        <Heading as="h2">What to include</Heading>
        {hasExclusions ? (
          <Button type="button" variant="ghost" size="sm" onClick={onReset}>
            Include All
          </Button>
        ) : null}
      </div>
      <Accordion type="multiple" className="mt-2 rounded-lg border border-border px-4">
        {groups.map((group) => {
          const includedCount = group.options.filter((option) => !excluded.has(option.id)).length
          return (
            <AccordionItem key={group.key} value={group.key} className="relative">
              {/* Beside the trigger, not inside it: a checkbox can't be nested in a button. */}
              <Checkbox
                aria-label={`Include ${group.title}`}
                checked={includedCount > 0}
                onCheckedChange={(checked) =>
                  onToggle(
                    group.options.map((option) => option.id),
                    checked === true
                  )
                }
                className="absolute top-[13px] left-0 z-10"
              />
              <AccordionTrigger className="ml-[30px]">
                <span className="font-medium text-foreground">{group.title}</span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {includedCount} of {group.options.length}
                </span>
              </AccordionTrigger>
              <AccordionContent className="ml-[30px]">
                <ul>
                  {group.options.map((option, index) => (
                    <OptionRow
                      key={`${option.id}-${index}`}
                      option={option}
                      isIncluded={!excluded.has(option.id)}
                      onToggle={(isIncluded) => onToggle([option.id], isIncluded)}
                    />
                  ))}
                </ul>
              </AccordionContent>
            </AccordionItem>
          )
        })}
      </Accordion>
    </section>
  )
}
