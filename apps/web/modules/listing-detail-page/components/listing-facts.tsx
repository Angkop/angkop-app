import { Banknote, Briefcase, GraduationCap, Globe, MapPin } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { getSalaryRangeParts } from '../utils'
import type { ListingDetail } from '../types'

export function ListingFacts({ listing }: { listing: ListingDetail }) {
  const translate = useTranslations()
  const formatter = useFormatter()

  const salary = getSalaryRangeParts(listing, formatter)
  const salarySuffix = salary?.period ? translate(`options.salaryPeriodSuffixes.${salary.period}`) : ''
  let salaryText: string | null = null
  if (salary?.minimum && salary.maximum) {
    salaryText = translate('listings.detail.salaryRange', {
      minimum: salary.minimum,
      maximum: salary.maximum,
      suffix: salarySuffix
    })
  } else if (salary) {
    salaryText = translate('listings.detail.salarySingle', {
      amount: salary.minimum ?? salary.maximum ?? '',
      suffix: salarySuffix
    })
  }

  const facts = [
    { icon: MapPin, label: translate('listings.detail.location'), value: listing.location },
    {
      icon: Globe,
      label: translate('listings.detail.workSetup'),
      value: listing.workSetup ? translate(`options.workSetups.${listing.workSetup}`) : null
    },
    {
      icon: Briefcase,
      label: translate('listings.detail.employmentType'),
      value: listing.employmentType ? translate(`options.employmentTypes.${listing.employmentType}`) : null
    },
    {
      icon: GraduationCap,
      label: translate('listings.detail.experienceLevel'),
      value: listing.experienceLevel ? translate(`options.careerLevels.${listing.experienceLevel}`) : null
    },
    { icon: Banknote, label: translate('listings.detail.salary'), value: salaryText }
  ]

  return (
    <div className='mt-4 grid grid-cols-1 gap-x-6 gap-y-3 rounded-md border border-border bg-muted/30 p-4 text-sm sm:grid-cols-2'>
      {facts.map(({ icon: Icon, label, value }) => (
        // A small label with its icon, and the value on its own line below, so a value always has
        // the full width and never breaks inside a word.
        <div key={label} className='min-w-0'>
          <p className='flex items-center gap-1.5 text-xs text-muted-foreground'>
            <Icon className='size-3.5 shrink-0' />
            {label}
          </p>
          <p
            className={cn('mt-0.5 break-words', value ? 'font-medium text-foreground' : 'text-muted-foreground italic')}
          >
            {value ?? translate('listings.detail.notSpecified')}
          </p>
        </div>
      ))}
    </div>
  )
}
