import type { InteractionEventType, Journey } from '@angkop/shared'
import { useFormatter, useTranslations } from 'next-intl'
import { StatStrip } from '@/components/stat-strip'
import { formatShortDate } from '@/lib/format'
import { Timeline, TimelineItem } from '@/modules/profile-page/components/timeline'
import { MILESTONE_ICONS } from '../constants'
import type { JourneyApplicationStats } from '../types'

function countFor(journey: Journey, eventType: InteractionEventType) {
  return journey.eventCounts.find((entry) => entry.eventType === eventType)?.count ?? 0
}

// From the user's first day to now: totals first, then each first-time milestone in order.
export function JourneyRoadmap({ journey, applications }: { journey: Journey; applications: JourneyApplicationStats }) {
  const translate = useTranslations('history')
  const formatter = useFormatter()
  const gapCaption =
    journey.skillGapsFlagged === 0
      ? translate('stats.gapsNone')
      : translate('stats.gapsCaption', { flagged: journey.skillGapsFlagged })

  return (
    <div className='flex flex-col gap-6'>
      <StatStrip
        items={[
          {
            label: translate('stats.viewed'),
            value: countFor(journey, 'view'),
            caption: translate('stats.viewedCaption')
          },
          {
            label: translate('stats.saved'),
            value: countFor(journey, 'save'),
            caption: translate('stats.savedCaption')
          },
          {
            label: translate('stats.inProgress'),
            value: applications.inProgress,
            caption: translate('stats.inProgressCaption', {
              total: applications.total,
              successful: applications.successful
            })
          },
          { label: translate('stats.gapsClosed'), value: journey.skillGapsClosed, caption: gapCaption }
        ]}
      />

      <Timeline>
        {journey.milestones.map((milestone, index) => {
          return (
            <TimelineItem
              key={milestone.kind}
              icon={MILESTONE_ICONS[milestone.kind]}
              title={translate(`milestones.${milestone.kind}.title`)}
              subtitle={translate(`milestones.${milestone.kind}.description`)}
              period={formatShortDate(formatter, milestone.date)}
              isLast={index === journey.milestones.length - 1}
            />
          )
        })}
      </Timeline>
    </div>
  )
}
