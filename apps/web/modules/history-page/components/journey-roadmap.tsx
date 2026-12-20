import moment from 'moment-timezone'
import type { InteractionEventType, Journey } from '@angkop/shared'
import { StatStrip } from '@/components/stat-strip'
import { DATE_FORMAT, MANILA_TIMEZONE } from '@/constants/date'
import { Timeline, TimelineItem } from '@/modules/profile-page/components/timeline'
import { MILESTONE_COPY } from '../constants'
import type { JourneyApplicationStats } from '../types'

function countFor(journey: Journey, eventType: InteractionEventType) {
  return journey.eventCounts.find((entry) => entry.eventType === eventType)?.count ?? 0
}

// From the user's first day to now: totals first, then each first-time milestone in order.
export function JourneyRoadmap({ journey, applications }: { journey: Journey; applications: JourneyApplicationStats }) {
  const gapCaption =
    journey.skillGapsFlagged === 0
      ? 'Save a job to see which skills to add'
      : `Added to your profile, of ${journey.skillGapsFlagged} flagged`

  return (
    <div className='flex flex-col gap-6'>
      <StatStrip
        items={[
          { label: 'Jobs viewed', value: countFor(journey, 'view'), caption: 'Listings you opened' },
          { label: 'Jobs saved', value: countFor(journey, 'save'), caption: 'Every save, even ones undone later' },
          {
            label: 'In progress',
            value: applications.inProgress,
            caption: `${applications.total} tracked, ${applications.successful} successful`
          },
          { label: 'Skill gaps closed', value: journey.skillGapsClosed, caption: gapCaption }
        ]}
      />

      <Timeline>
        {journey.milestones.map((milestone, index) => {
          const copy = MILESTONE_COPY[milestone.kind]
          return (
            <TimelineItem
              key={milestone.kind}
              icon={copy.icon}
              title={copy.title}
              subtitle={copy.description}
              period={moment(milestone.date).tz(MANILA_TIMEZONE).format(DATE_FORMAT)}
              isLast={index === journey.milestones.length - 1}
            />
          )
        })}
      </Timeline>
    </div>
  )
}
