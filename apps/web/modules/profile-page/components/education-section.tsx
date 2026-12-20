import { GraduationCap } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { SectionEmpty } from './section-empty'
import { Timeline, TimelineItem } from './timeline'
import type { MeProfile } from '../types'

export function EducationSection({ education }: { education: MeProfile['education'] }) {
  const translate = useTranslations('profile.view')
  if (education.length === 0) return <SectionEmpty section="education" />

  function formatPeriod(startYear: number | null, endYear: number | null) {
    if (!startYear) return ''
    return translate('period', {
      start: String(startYear),
      end: endYear ? String(endYear) : translate('present')
    })
  }

  return (
    <Timeline>
      {education.map((item, index) => (
        <TimelineItem
          key={index}
          icon={GraduationCap}
          title={item.school || translate('untitledSchool')}
          subtitle={[item.degree, item.fieldOfStudy].filter(Boolean).join(', ')}
          period={formatPeriod(item.startYear, item.endYear)}
          description={item.description}
          isLast={index === education.length - 1}
        />
      ))}
    </Timeline>
  )
}
