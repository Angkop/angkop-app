import Link from 'next/link'
import moment from 'moment-timezone'
import { INTERACTION_EVENT_LABELS, type InteractionEventType, type InteractionHistoryItem } from '@angkop/shared'
import { Badge } from '@/components/ui/badge'
import { DataTable, type DataTableColumn } from '@/components/common/data-table'
import { DATE_FORMAT, MANILA_TIMEZONE } from '@/constants/date'
import { EVENT_TYPE_ICONS } from '../constants'

function formatDate(iso: string) {
  return moment(iso).tz(MANILA_TIMEZONE).format(DATE_FORMAT)
}

function EventBadge({ eventType }: { eventType: InteractionEventType }) {
  const Icon = EVENT_TYPE_ICONS[eventType]
  return (
    <Badge variant='outline' className='gap-1.5'>
      <Icon className='size-3.5' aria-hidden />
      {INTERACTION_EVENT_LABELS[eventType]}
    </Badge>
  )
}

function JobLink({ job }: { job: InteractionHistoryItem['job'] }) {
  return (
    <Link href={`/listings/${job.id}`} className='block min-w-0 hover:underline'>
      <span className='block truncate text-sm font-medium text-foreground'>{job.title}</span>
      <span className='block truncate text-xs text-muted-foreground'>{job.company}</span>
    </Link>
  )
}

const COLUMNS: DataTableColumn<InteractionHistoryItem>[] = [
  {
    key: 'activity',
    header: 'Activity',
    className: 'w-36',
    cell: (item) => <EventBadge eventType={item.eventType} />
  },
  {
    key: 'job',
    header: 'Job',
    className: 'max-w-0 w-full',
    cell: (item) => <JobLink job={item.job} />
  },
  {
    key: 'date',
    header: 'Date',
    className: 'w-36 text-right whitespace-nowrap',
    cell: (item) => (
      <time dateTime={item.createdAt} className='text-sm text-muted-foreground'>
        {formatDate(item.createdAt)}
      </time>
    )
  }
]

function renderStackedRow(item: InteractionHistoryItem) {
  return (
    <div className='flex flex-col gap-2 rounded-lg border border-border p-4'>
      <div className='flex items-center justify-between gap-3'>
        <EventBadge eventType={item.eventType} />
        <time dateTime={item.createdAt} className='text-xs text-muted-foreground'>
          {formatDate(item.createdAt)}
        </time>
      </div>
      <JobLink job={item.job} />
    </div>
  )
}

// A table from `md` up; below that each event is a stacked row, so the page never scrolls sideways.
// Loading and the empty state are handled by the page, which also owns the filter.
export function HistoryList({ items }: { items: InteractionHistoryItem[] }) {
  return (
    <DataTable
      caption='Your activity on Angkop'
      columns={COLUMNS}
      rows={items}
      getRowKey={(item) => item.id}
      renderStackedRow={renderStackedRow}
      emptyState={null}
    />
  )
}
