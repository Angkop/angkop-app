import Link from 'next/link'
import moment from 'moment-timezone'
import { INTERACTION_EVENT_LABELS, type InteractionEventType, type InteractionHistoryItem } from '@angkop/shared'
import { Heading } from '@/components/common/typography'
import { DATE_FORMAT, MANILA_TIMEZONE, TIME_FORMAT } from '@/constants/date'
import { EVENT_TYPE_ICONS } from '../constants'
import { groupByDay, type HistoryDay } from '../lib/group-by-day'

// "Viewed 4 jobs, saved 2, dismissed 1"
function summarize(counts: HistoryDay['counts']) {
  return counts
    .map(({ eventType, count }, index) => {
      const label = INTERACTION_EVENT_LABELS[eventType]
      if (index > 0) return `${label.toLowerCase()} ${count}`
      return `${label} ${count} job${count === 1 ? '' : 's'}`
    })
    .join(', ')
}

function EventChip({ eventType }: { eventType: InteractionEventType }) {
  const Icon = EVENT_TYPE_ICONS[eventType]
  return (
    <span className='flex h-6 w-fit items-center gap-1.5 rounded-full border border-border bg-muted px-2 text-xs font-medium text-muted-foreground'>
      <Icon className='size-3.5' aria-hidden />
      {INTERACTION_EVENT_LABELS[eventType]}
    </span>
  )
}

function EventRow({ item }: { item: InteractionHistoryItem }) {
  const Icon = EVENT_TYPE_ICONS[item.eventType]
  return (
    <li className='flex items-start gap-3 py-3'>
      <span className='mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border border-border text-muted-foreground'>
        <Icon className='size-3.5' aria-hidden />
        <span className='sr-only'>{INTERACTION_EVENT_LABELS[item.eventType]}</span>
      </span>
      <Link href={`/listings/${item.job.id}`} className='min-w-0 flex-1 hover:underline'>
        <span className='block truncate text-sm font-medium text-foreground'>{item.job.title}</span>
        <span className='block truncate text-xs text-muted-foreground'>{item.job.company}</span>
      </Link>
      <time dateTime={item.createdAt} className='shrink-0 pt-0.5 text-xs text-muted-foreground tabular-nums'>
        {moment(item.createdAt).tz(MANILA_TIMEZONE).format(TIME_FORMAT)}
      </time>
    </li>
  )
}

function DayEntry({ day }: { day: HistoryDay }) {
  const total = day.items.length
  return (
    <li className='relative flex flex-col gap-y-4 md:flex-row'>
      {/* Left: the day and its event count, pinned while its events scroll past. */}
      <div className='shrink-0 md:w-40'>
        <div className='flex items-center gap-3 md:sticky md:top-20 md:block md:pb-10'>
          <time dateTime={day.day} className='block text-sm font-medium text-muted-foreground md:mb-3'>
            {moment.tz(day.day, MANILA_TIMEZONE).format(DATE_FORMAT)}
          </time>
          <span
            className='relative z-10 inline-flex size-10 items-center justify-center rounded-lg border border-border bg-background text-sm font-bold text-foreground tabular-nums'
            aria-label={`${total} event${total === 1 ? '' : 's'}`}
          >
            {total}
          </span>
        </div>
      </div>

      {/* Right: the timeline line and dot, then the day's summary and events. */}
      <div className='relative flex-1 pb-10 md:pl-8'>
        <div className='absolute top-2 left-0 hidden h-full w-px bg-border md:block' aria-hidden>
          <div className='absolute size-3 -translate-x-1/2 rounded-full bg-primary' />
        </div>

        <div className='flex flex-col gap-4'>
          <div className='flex flex-col gap-2'>
            <Heading as='h3' variant='title' className='text-balance'>
              {summarize(day.counts)}
            </Heading>
            <div className='flex flex-wrap gap-2'>
              {day.counts.map(({ eventType }) => (
                <EventChip key={eventType} eventType={eventType} />
              ))}
            </div>
          </div>
          <ul className='divide-y divide-border'>
            {day.items.map((item) => (
              <EventRow key={item.id} item={item} />
            ))}
          </ul>
        </div>
      </div>
    </li>
  )
}

// The current page of activity as a changelog: one entry per Manila day, newest first.
// Loading, empty and error states are handled by the page, which also owns the filter.
export function ActivityChangelog({ items }: { items: InteractionHistoryItem[] }) {
  const days = groupByDay(items)
  return (
    <ol aria-label='Your activity on Angkop, by day' className='relative'>
      {days.map((day) => (
        <DayEntry key={day.day} day={day} />
      ))}
    </ol>
  )
}
