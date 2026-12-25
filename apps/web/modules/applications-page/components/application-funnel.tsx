import type { ApplicationStatus } from '@angkop/shared'
import { Numeral } from '@/components/common/typography'
import type { SavedJobStats } from '../types'

type FunnelStep = {
  label: string
  value: number
  // Share of the step before it, or null for the first step.
  rate: string | null
  caption: string
  // Share of every saved job, for the bar.
  percentOfTotal: number
}

function percent(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.round((part / whole) * 100)
}

// How many applications reached each stage. Reaching a stage counts every status past it too, so
// an offer also counts as applied and interviewed. The counts come straight from the server.
function buildSteps(stats: SavedJobStats): FunnelStep[] {
  const counts = new Map<ApplicationStatus, number>(stats.statusCounts.map((entry) => [entry.status, entry.count]))
  const count = (status: ApplicationStatus) => counts.get(status) ?? 0

  const saved = stats.total
  const applied = saved - count('PENDING')
  const interviewing =
    count('AWAITING_INTERVIEW') + count('ONGOING_INTERVIEW') + count('INTERVIEWED') + count('SUCCESSFUL')
  const offers = count('SUCCESSFUL')
  const notApplied = count('PENDING')

  return [
    { label: 'Saved', value: saved, rate: null, caption: 'Jobs you are tracking', percentOfTotal: 100 },
    {
      label: 'Applied',
      value: applied,
      rate: `${percent(applied, saved)}% of saved`,
      caption: notApplied > 0 ? `${notApplied} still waiting for you to apply` : 'You applied to every saved job',
      percentOfTotal: percent(applied, saved)
    },
    {
      label: 'Interviewing',
      value: interviewing,
      rate: `${percent(interviewing, applied)}% of applied`,
      caption: `${stats.upcomingInterviews} with an interview date set`,
      percentOfTotal: percent(interviewing, saved)
    },
    {
      label: 'Offers',
      value: offers,
      rate: `${percent(offers, interviewing)}% of interviews`,
      caption: offers === 1 ? 'Offer received' : 'Offers received',
      percentOfTotal: percent(offers, saved)
    }
  ]
}

export function ApplicationFunnel({ stats }: { stats: SavedJobStats }) {
  const steps = buildSteps(stats)

  return (
    <section
      aria-label='Application funnel'
      className='grid grid-cols-2 divide-border overflow-hidden rounded-lg border border-border lg:grid-cols-4 lg:divide-x'
    >
      {steps.map((step) => (
        <div key={step.label} className='flex flex-col gap-2 border-border p-4 max-lg:odd:border-r max-lg:[&:nth-child(-n+2)]:border-b'>
          <div className='flex items-baseline justify-between gap-2'>
            <p className='text-xs font-medium text-muted-foreground'>{step.label}</p>
            {step.rate ? <p className='text-xs text-muted-foreground'>{step.rate}</p> : null}
          </div>
          <p className='text-foreground'>
            <Numeral size='lg'>{step.value}</Numeral>
          </p>
          <div
            className='h-1.5 w-full overflow-hidden rounded-full bg-muted'
            role='progressbar'
            aria-label={`${step.label}: ${step.percentOfTotal}% of saved jobs`}
            aria-valuenow={step.percentOfTotal}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            {/* SAFE: a data-driven width has no Tailwind class; same pattern as ScoreMeter. */}
            <div className='h-full rounded-full bg-primary' style={{ width: `${step.percentOfTotal}%` }} />
          </div>
          <p className='text-xs text-muted-foreground'>{step.caption}</p>
        </div>
      ))}
    </section>
  )
}
