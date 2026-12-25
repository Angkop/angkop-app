'use client'

import moment from 'moment-timezone'
import { CalendarClock, Clock } from 'lucide-react'
import { Heading } from '@/components/common/typography'
import { Button } from '@/components/ui/button'
import { MANILA_TIMEZONE } from '@/constants/date'
import { cn } from '@/lib/utils'
import type { UpNextJob } from '../types'

function interviewLabel(interviewDate: string): string {
  const today = moment().tz(MANILA_TIMEZONE).startOf('day')
  // Interview dates are saved as a calendar day, so they're read as one, not shifted to Manila.
  const day = moment.utc(interviewDate).startOf('day')
  const days = moment.utc(day.format('YYYY-MM-DD')).diff(moment.utc(today.format('YYYY-MM-DD')), 'days')
  if (days <= 0) return 'Interview today'
  if (days === 1) return 'Interview tomorrow'
  return `Interview in ${days} days`
}

function staleLabel(job: UpNextJob): string {
  const days = Math.max(1, moment().diff(moment(job.updatedAt), 'days'))
  return job.status === 'PENDING' ? `Saved ${days} days ago, not applied` : `No update in ${days} days`
}

function UpNextItem({
  kind,
  job,
  onOpen
}: {
  kind: 'interview' | 'stale'
  job: UpNextJob
  onOpen: () => void
}) {
  const date = kind === 'interview' && job.interviewDate ? moment.utc(job.interviewDate) : null
  const Icon = kind === 'interview' ? CalendarClock : Clock

  return (
    <li
      className={cn(
        'flex items-center gap-3 rounded-lg p-3',
        kind === 'interview' ? 'bg-accent' : 'bg-muted'
      )}
    >
      {date ? (
        <div className='flex w-11 shrink-0 flex-col items-center rounded-md border border-border bg-card py-1'>
          <span className='text-2xs font-semibold text-primary uppercase'>{date.format('MMM')}</span>
          <span className='text-base leading-tight font-semibold text-foreground'>{date.format('D')}</span>
        </div>
      ) : (
        <span className='flex size-11 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground'>
          <Icon className='size-4' />
        </span>
      )}
      <div className='min-w-0 flex-1'>
        <p className='text-xs font-semibold text-foreground'>
          {kind === 'interview' && job.interviewDate ? interviewLabel(job.interviewDate) : staleLabel(job)}
        </p>
        <p className='truncate text-sm text-foreground'>{job.job.title}</p>
        <p className='truncate text-xs text-muted-foreground'>{job.job.company}</p>
      </div>
      <Button variant='ghost' size='sm' onClick={onOpen} aria-label={`Open ${job.job.title} at ${job.job.company}`}>
        {kind === 'interview' ? 'View Details' : 'Update Status'}
      </Button>
    </li>
  )
}

// Interviews coming up and applications that have gone quiet: the things worth doing next.
export function UpNextPanel({
  upcomingInterviews,
  needsAttention,
  onOpen
}: {
  upcomingInterviews: UpNextJob[]
  needsAttention: UpNextJob[]
  // Opens the sheet, which loads the rest of the application itself.
  onOpen: (jobId: string) => void
}) {
  if (upcomingInterviews.length === 0 && needsAttention.length === 0) return null

  return (
    <section aria-labelledby='up-next-heading' className='space-y-3 rounded-lg border border-border p-4'>
      <div className='flex flex-wrap items-baseline gap-x-2'>
        <Heading as='h2' variant='section' id='up-next-heading'>
          Up next
        </Heading>
        <p className='text-xs text-muted-foreground'>Interviews coming up and applications that need a nudge</p>
      </div>
      <ul className='grid gap-2 md:grid-cols-2'>
        {upcomingInterviews.map((job) => (
          <UpNextItem key={`interview-${job.id}`} kind='interview' job={job} onOpen={() => onOpen(job.job.id)} />
        ))}
        {needsAttention.map((job) => (
          <UpNextItem key={`stale-${job.id}`} kind='stale' job={job} onOpen={() => onOpen(job.job.id)} />
        ))}
      </ul>
    </section>
  )
}
