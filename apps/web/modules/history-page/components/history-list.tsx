import Link from 'next/link'
import type { InteractionEventType, InteractionHistoryItem } from '@angkop/shared'
import { useFormatter, useTranslations } from 'next-intl'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatShortDate } from '@/lib/format'
import { EVENT_TYPE_ICONS } from '../constants'

function EventBadge({ eventType }: { eventType: InteractionEventType }) {
  const translate = useTranslations('options.interactionEvents')
  const Icon = EVENT_TYPE_ICONS[eventType]
  return (
    <Badge variant='outline' className='gap-1.5'>
      <Icon className='size-3.5' aria-hidden />
      {translate(eventType)}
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
  const translate = useTranslations('history.table')
  const formatter = useFormatter()

  return (
    <>
      <div className='hidden sm:block'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className='w-36'>{translate('activity')}</TableHead>
              <TableHead>{translate('job')}</TableHead>
              <TableHead className='w-36 text-right'>{translate('date')}</TableHead>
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
                  <time dateTime={item.createdAt}>{formatShortDate(formatter, item.createdAt)}</time>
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
                {formatShortDate(formatter, item.createdAt)}
              </time>
            </div>
            <JobLink job={item.job} />
          </li>
        ))}
      </ul>
    </>
  )
}
