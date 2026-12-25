import Link from 'next/link'
import type { SkillGapJob } from '@angkop/shared'
import { cn } from '@/lib/utils'
import { MAX_DEMAND_SEGMENTS, VISIBLE_JOB_COUNT } from '../constants'

// How many saved jobs list the skill, as a share of all saved jobs, and which ones they are.
export function DemandMeter({ jobs, savedJobCount }: { jobs: SkillGapJob[]; savedJobCount: number }) {
  const total = Math.max(savedJobCount, jobs.length, 1)
  const visible = jobs.slice(0, VISIBLE_JOB_COUNT)
  const hiddenCount = jobs.length - visible.length
  // One segment per saved job, up to MAX_DEMAND_SEGMENTS; past that each stands for a share.
  const segmentCount = Math.min(total, MAX_DEMAND_SEGMENTS)
  const filledCount = jobs.length === 0 ? 0 : Math.max(1, Math.round((jobs.length / total) * segmentCount))
  const segments = Array.from({ length: segmentCount }, (_, index) => index < filledCount)

  return (
    <div className='space-y-1.5'>
      <p className='text-xs font-medium text-muted-foreground'>Demand</p>
      <div className='flex items-center gap-2.5'>
        <div className='flex shrink-0 gap-1' aria-hidden='true'>
          {segments.map((isFilled, index) => (
            <span key={index} className={cn('h-1.5 w-2.5 rounded-full', isFilled ? 'bg-primary' : 'bg-muted')} />
          ))}
        </div>
        <p className='text-sm text-foreground'>
          Needed by {jobs.length} of {total} saved {total === 1 ? 'job' : 'jobs'}
        </p>
      </div>
      {visible.length > 0 ? (
        <ul className='flex flex-wrap items-center gap-1.5 pt-0.5'>
          {visible.map((job) => (
            <li key={job.id}>
              <Link
                href={`/matches/${job.id}`}
                title={`${job.title} at ${job.company}`}
                aria-label={`${job.title} at ${job.company}`}
                className='inline-flex max-w-44 items-center rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground'
              >
                <span className='truncate'>{job.company}</span>
              </Link>
            </li>
          ))}
          {hiddenCount > 0 ? <li className='text-xs text-muted-foreground'>+{hiddenCount} more</li> : null}
        </ul>
      ) : null}
    </div>
  )
}
