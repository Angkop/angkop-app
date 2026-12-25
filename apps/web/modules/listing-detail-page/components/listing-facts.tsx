import { Banknote, Briefcase, GraduationCap, Globe, MapPin } from 'lucide-react'
import { CAREER_LEVEL_LABELS, EMPLOYMENT_TYPE_LABELS, WORK_SETUP_LABELS } from '@angkop/shared'
import { cn } from '@/lib/utils'
import { formatSalaryRange } from '@/lib/salary'
import type { ListingDetail } from '../types'

export function ListingFacts({ listing }: { listing: ListingDetail }) {
  const facts = [
    { icon: MapPin, label: 'Location', value: listing.location },
    { icon: Globe, label: 'Work Setup', value: listing.workSetup ? WORK_SETUP_LABELS[listing.workSetup] : null },
    {
      icon: Briefcase,
      label: 'Employment Type',
      value: listing.employmentType ? EMPLOYMENT_TYPE_LABELS[listing.employmentType] : null
    },
    {
      icon: GraduationCap,
      label: 'Experience Level',
      value: listing.experienceLevel ? CAREER_LEVEL_LABELS[listing.experienceLevel] : null
    },
    { icon: Banknote, label: 'Salary', value: formatSalaryRange(listing) }
  ]

  return (
    <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 rounded-md border border-border bg-muted/30 p-4 text-sm sm:grid-cols-2">
      {facts.map(({ icon: Icon, label, value }) => (
        // A small label with its icon, and the value on its own line below, so a value always has
        // the full width and never breaks inside a word.
        <div key={label} className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Icon className="size-3.5 shrink-0" />
            {label}
          </p>
          <p className={cn('mt-0.5 break-words', value ? 'font-medium text-foreground' : 'text-muted-foreground italic')}>
            {value ?? 'Not specified'}
          </p>
        </div>
      ))}
    </div>
  )
}
