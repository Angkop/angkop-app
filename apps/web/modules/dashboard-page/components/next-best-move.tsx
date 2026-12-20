import { useTranslations } from 'next-intl'
import { HEADING_CLASS_NAMES } from '@/components/common/typography'
import { NavLink } from '@/components/nav-link'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { DashboardMatch } from '../types'
import { ScoreRing } from './score-ring'

// The one match to act on, set apart in its own panel: big title, the score as a ring, and the
// single primary action on the page. Everything else about the job lives on its match page.
export function NextBestMove({ match }: { match: DashboardMatch }) {
  const translate = useTranslations('dashboard')

  return (
    <section
      aria-labelledby="next-best-move-heading"
      className="rounded-2xl border border-primary/20 bg-accent/50 p-6 sm:p-8"
    >
      {/* Phone order is text, score, actions. From `sm` the score sits on the right across both rows. */}
      <div className="grid gap-6 sm:grid-cols-[1fr_auto] sm:gap-x-10">
        <div className="min-w-0">
          <h2
            id="next-best-move-heading"
            className="inline-block rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary"
          >
            {translate('nextBestMove')}
          </h2>
          <p className={cn(HEADING_CLASS_NAMES.hero, 'mt-4 text-foreground sm:text-4xl')}>
            {match.job.title}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {match.job.company}
            {match.job.sourceName ? ` · ${match.job.sourceName}` : ''}
          </p>
        </div>

        <div className="justify-self-center sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:self-center sm:justify-self-end">
          <ScoreRing score={match.hybridScore} />
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <NavLink
            href={`/matches/${match.job.id}`}
            pendingLabel={translate('openingMatch')}
            className={buttonVariants({ size: 'lg', className: 'w-full sm:w-auto' })}
          >
            {translate('viewMatch')}
          </NavLink>
        </div>
      </div>
    </section>
  )
}
