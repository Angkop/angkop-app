import { cn } from '@/lib/utils'
import { MAX_DEMAND_SEGMENTS } from '../constants'

// How many saved jobs list the skill, as a share of all saved jobs.
export function DemandMeter({ jobCount, savedJobCount }: { jobCount: number; savedJobCount: number }) {
  const total = Math.max(savedJobCount, jobCount, 1)
  // One segment per saved job, up to MAX_DEMAND_SEGMENTS; past that each stands for a share.
  const segmentCount = Math.min(total, MAX_DEMAND_SEGMENTS)
  const filledCount = jobCount === 0 ? 0 : Math.max(1, Math.round((jobCount / total) * segmentCount))
  const segments = Array.from({ length: segmentCount }, (_, index) => index < filledCount)

  return (
    <div className='flex items-center gap-2.5'>
      <div className='flex shrink-0 gap-1' aria-hidden='true'>
        {segments.map((isFilled, index) => (
          <span key={index} className={cn('h-1.5 w-2.5 rounded-full', isFilled ? 'bg-primary' : 'bg-muted')} />
        ))}
      </div>
      <p className='text-sm text-foreground'>
        Needed by {jobCount} of {total} saved {total === 1 ? 'job' : 'jobs'}
      </p>
    </div>
  )
}
