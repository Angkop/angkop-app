import type { ReactNode } from 'react'
import { Briefcase, GraduationCap, Globe, MapPin } from 'lucide-react'
import { CAREER_LEVEL_LABELS, EMPLOYMENT_TYPE_LABELS, WORK_SETUP_LABELS } from '@angkop/shared'
import { formatSalaryRange } from '@/lib/salary'
import { cn } from '@/lib/utils'
import type { ListingDetail } from '../types'

// The sidebar panel: salary first (the fact most postings bury), then the rest of the decision
// facts, then whatever actions the page passes in. A missing fact says so instead of vanishing,
// so "not stated in the posting" never reads as "not shown here".
export function ListingKeyFacts({ listing, children }: { listing: ListingDetail; children: ReactNode }) {
  const salary = formatSalaryRange(listing)
  const facts = [
    { icon: MapPin, label: 'Location', value: listing.location },
    { icon: Globe, label: 'Work setup', value: listing.workSetup ? WORK_SETUP_LABELS[listing.workSetup] : null },
    {
      icon: Briefcase,
      label: 'Employment type',
      value: listing.employmentType ? EMPLOYMENT_TYPE_LABELS[listing.employmentType] : null
    },
    {
      icon: GraduationCap,
      label: 'Experience level',
      value: listing.experienceLevel ? CAREER_LEVEL_LABELS[listing.experienceLevel] : null
    }
  ]

  return (
    <section aria-label="Key facts" className="rounded-lg border border-border bg-card p-5">
      <p className="text-xs text-muted-foreground">Salary</p>
      <p
        className={cn(
          'mt-1 break-words tabular-nums',
          salary ? 'text-xl font-semibold tracking-tight text-foreground' : 'text-sm text-muted-foreground'
        )}
      >
        {salary ?? 'Not stated in the posting'}
      </p>

      <dl className="mt-5 space-y-3 border-t border-border pt-5">
        {facts.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex gap-3">
            <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className={cn('text-sm break-words', value ? 'font-medium text-foreground' : 'text-muted-foreground')}>
                {value ?? 'Not specified'}
              </dd>
            </div>
          </div>
        ))}
      </dl>

      <div className="mt-5 border-t border-border pt-5">{children}</div>
    </section>
  )
}
