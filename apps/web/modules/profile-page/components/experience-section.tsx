import { Briefcase } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { formatMonthYear } from '@/lib/format'
import { SectionEmpty } from './section-empty'
import { Timeline, TimelineItem } from './timeline'
import type { MeProfile } from '../types'

export function ExperienceSection({ experience }: { experience: MeProfile['experience'] }) {
  const translate = useTranslations()
  const formatter = useFormatter()
  if (experience.length === 0) return <SectionEmpty section="experience" />

  return (
    <Timeline>
      {experience.map((item, index) => (
        <TimelineItem
          key={index}
          icon={Briefcase}
          title={item.title || translate('profile.view.untitledRole')}
          subtitle={
            item.employmentType
              ? [item.company, translate(`options.employmentTypes.${item.employmentType}`)].join(' · ')
              : item.company
          }
          period={translate('profile.view.period', {
            start: formatMonthYear(formatter, item.startDate),
            end:
              item.current || !item.endDate
                ? translate('profile.view.present')
                : formatMonthYear(formatter, item.endDate)
          })}
          description={item.description}
          isLast={index === experience.length - 1}
        />
      ))}
    </Timeline>
  )
}
