import { Award } from 'lucide-react'
import { useFormatter } from 'next-intl'
import { formatMonthYear } from '@/lib/format'
import { SectionEmpty } from './section-empty'
import { Timeline, TimelineItem } from './timeline'
import type { MeProfile } from '../types'

export function CertificationsSection({ certifications }: { certifications: MeProfile['certifications'] }) {
  const formatter = useFormatter()
  if (certifications.length === 0) return <SectionEmpty section="certifications" />

  return (
    <Timeline>
      {certifications.map((item, index) => (
        <TimelineItem
          key={index}
          icon={Award}
          title={item.name}
          subtitle={item.issuer}
          period={item.issueDate ? formatMonthYear(formatter, item.issueDate) : ''}
          isLast={index === certifications.length - 1}
        />
      ))}
    </Timeline>
  )
}
