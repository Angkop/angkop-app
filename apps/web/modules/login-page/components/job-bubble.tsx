import { Check, Plus } from 'lucide-react'
import type { Ref } from 'react'
import { useFormatter, useTranslations } from 'next-intl'
import { MatchScoreBadge } from '@/components/match-score-badge'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { JOBS, SKILLS } from '../constants'
import type { BubbleView } from './shift-model'
import { ThinkingDots } from './thinking-dots'
import { formatMatchPercent } from '@/lib/format'

const BAR =
  'h-full origin-left rounded-full animate-[angkop-bar_1.2s_ease-out_both] motion-reduce:animate-none'

// What the beaver is wondering over its head. At a desk: how well it fits that job. It thinks
// for a moment, then shows the match as a percentage with its label, and the one skill that
// would close the gap. In the middle: its skills, set against both jobs, closest first.
// Positioned over the head by BeaverShift, which writes its transform.
export function JobBubble({
  job,
  view,
  isVisible,
  ref
}: {
  job: number
  view: BubbleView
  isVisible: boolean
  ref?: Ref<HTMLDivElement>
}) {
  const translate = useTranslations('login.hero')
  const formatter = useFormatter()
  const current = JOBS[job]
  const ranked = [...JOBS].sort((a, b) => b.score - a.score)

  return (
    <div ref={ref} aria-hidden="true" className="absolute top-0 left-0 w-max will-change-transform">
      <div
        className={cn(
          'origin-bottom transition duration-300 ease-out',
          isVisible ? 'scale-100 opacity-100' : 'scale-90 opacity-0'
        )}
      >
        {view === 'compare' ? (
          <div className="w-64 rounded-2xl border border-border bg-background px-4 py-3 shadow-xl lg:w-80">
            <p className="text-xs text-muted-foreground">{translate('mySkills')}</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {SKILLS.map((skill) => (
                <Badge key={skill}>{translate(`skills.${skill}`)}</Badge>
              ))}
            </div>
            {/* Below desktop the bubble has no room for both jobs, so it names the closer one. */}
            <p className="mt-2.5 flex items-center gap-1 text-xs text-muted-foreground lg:hidden">
              <Check className="size-3.5 text-primary" />
              <span>
                {translate.rich('closerTo', {
                  title: translate(`jobs.${ranked[0].key}.title`),
                  percent: formatMatchPercent(formatter, ranked[0].score),
                  emphasis: (chunks) => <span className="font-semibold text-foreground">{chunks}</span>
                })}
              </span>
            </p>
            <div className="hidden lg:block">
              <p className="mt-3 text-xs text-muted-foreground">{translate('whichIsCloser')}</p>
              {ranked.map((entry, index) => (
                <div
                  key={entry.key}
                  className={cn(
                    'mt-1.5 rounded-xl border px-3 py-2',
                    index === 0 ? 'border-primary/40 bg-primary/5' : 'border-border'
                  )}
                >
                  <p className="flex items-center gap-1 text-sm font-semibold text-foreground">
                    {index === 0 && <Check className="size-3.5 text-primary" />}
                    {translate(`jobs.${entry.key}.title`)}
                  </p>
                  <div className="mt-1.5 flex items-center gap-3">
                    <MatchScoreBadge score={entry.score} />
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <div className={cn(BAR, entry.bar, entry.fill)} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="w-56 rounded-2xl border border-border bg-background px-4 py-3 shadow-xl">
            <p className="text-xs text-muted-foreground">{translate('howWellDoIFit')}</p>
            <p className="mt-0.5 text-base font-semibold tracking-tight text-foreground">
              {translate(`jobs.${current.key}.title`)}
            </p>

            {view === 'scored' ? (
              <>
                <div className="mt-2.5">
                  <MatchScoreBadge score={current.score} />
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div className={cn(BAR, current.bar, current.fill)} />
                </div>
                <p className="mt-2.5 flex items-center gap-1.5 text-sm font-medium text-foreground">
                  <Plus className="size-3.5 text-primary" />
                  {translate(`jobs.${current.key}.gap`)}
                </p>
              </>
            ) : (
              <ThinkingDots className="mt-3.5" />
            )}
          </div>
        )}
        <span className="mx-auto mt-1.5 block size-3 rounded-full border border-border bg-background shadow-sm" />
        <span className="mx-auto mt-1 block size-1.5 rounded-full border border-border bg-background" />
      </div>
    </div>
  )
}
