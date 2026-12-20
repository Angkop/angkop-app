import Link from 'next/link'
import moment from 'moment-timezone'
import { INTERACTION_EVENT_LABELS, type InteractionEventType, type InteractionHistoryItem } from '@angkop/shared'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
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

// A table from `sm` up; below that each event is a stacked row, so the page never scrolls sideways.
export function HistoryList({ items }: { items: InteractionHistoryItem[] }) {
  return (
    <>
      <div className='hidden sm:block'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className='w-36'>Activity</TableHead>
              <TableHead>Job</TableHead>
              <TableHead className='w-36 text-right'>Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.id}>
                <TableCell>
                  <EventBadge eventType={item.eventType} />
                </TableCell>
                <TableCell className='max-w-0'>
                  <JobLink job={item.job} />
                </TableCell>
                <TableCell className='text-right text-sm whitespace-nowrap text-muted-foreground'>
                  <time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className='divide-y divide-border rounded-xl border border-border sm:hidden'>
        {items.map((item) => (
          <li key={item.id} className='flex flex-col gap-2 p-4'>
            <div className='flex items-center justify-between gap-3'>
              <EventBadge eventType={item.eventType} />
              <time dateTime={item.createdAt} className='text-xs text-muted-foreground'>
                {formatDate(item.createdAt)}
              </time>
            </div>
            <JobLink job={item.job} />
          </li>
        ))}
      </ul>
    </>
  )
}
