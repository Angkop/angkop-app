'use client'

import { useQuery } from '@apollo/client/react'
import { PREFERENCE_FACTOR_LABELS, type PreferenceFit } from '@angkop/shared'
import { CheckCircle2, GraduationCap } from 'lucide-react'
import { Heading } from '@/components/common/typography'
import { ErrorMessage } from '@/components/error-message'
import { MatchExplanationPanel } from '@/components/match-explanation-panel'
import { MatchScoreBadge, variantForScore } from '@/components/match-score-badge'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useMatchExplanation } from '@/hooks/use-match-explanation'
import {
  JOB_MATCH_BREAKDOWN_QUERY,
  NO_ACTIVITY_SCORE_REASON,
  NO_PREFERENCE_FIT_REASON,
  type JobMatchBreakdownQueryResult
} from '@/lib/job-match-insight'
import { cn } from '@/lib/utils'

function describeFactors({ factors }: PreferenceFit): string {
  return factors.map(({ factor, score }) => `${PREFERENCE_FACTOR_LABELS[factor]} ${Math.round(score * 100)}%`).join(' · ')
}

// `score` is null when there was nothing to score; `reason` then says why.
function ScoreMeter({ label, score, reason }: { label: string; score: number | null; reason?: string }) {
  if (score === null) {
    return (
      <div className='space-y-1.5'>
        <div className='flex items-center justify-between text-xs'>
          <span className='font-medium text-foreground'>{label}</span>
          <span className='text-muted-foreground'>No score yet</span>
        </div>
        {reason ? <p className='text-xs leading-relaxed text-muted-foreground'>{reason}</p> : null}
      </div>
    )
  }
  const percent = Math.round(score * 100)
  const variant = variantForScore(score)
  return (
    <div className='space-y-1.5'>
      <div className='flex items-center justify-between text-xs'>
        <span className='font-medium text-foreground'>{label}</span>
        <span className='text-muted-foreground tabular-nums'>{percent}%</span>
      </div>
      <div
        className='h-2 w-full overflow-hidden rounded-full bg-muted'
        role='progressbar'
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        {/* SAFE: a data-driven width has no Tailwind class. */}
        <div
          className={cn(
            'h-full rounded-full',
            variant === 'strong' ? 'bg-match-strong' : variant === 'partial' ? 'bg-match-partial' : 'bg-match-weak'
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
      {reason ? <p className='text-xs leading-relaxed text-muted-foreground'>{reason}</p> : null}
    </div>
  )
}

// Why this job matched: the scores and skill lists from the server, plus the AI explanation
// (written only when the user asks for it).
export function ApplicationMatch({ jobId }: { jobId: string }) {
  const explanation = useMatchExplanation(jobId)
  const insight = explanation.explanation
  const scores = useQuery<JobMatchBreakdownQueryResult>(JOB_MATCH_BREAKDOWN_QUERY, {
    variables: { jobId },
    fetchPolicy: 'cache-and-network'
  })
  const breakdown = scores.data?.jobMatchBreakdown

  return (
    <section aria-labelledby='sheet-match-heading' className='space-y-4 rounded-lg border border-border p-4'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <Heading as='h3' variant='section' id='sheet-match-heading'>
          Why it matches
        </Heading>
        {breakdown ? <MatchScoreBadge score={breakdown.hybridScore} /> : null}
      </div>

      {scores.loading && !breakdown ? (
        <div className='space-y-3'>
          <Skeleton className='h-8 w-full' />
          <Skeleton className='h-8 w-full' />
        </div>
      ) : null}

      {scores.error && !breakdown ? (
        <ErrorMessage onRetry={scores.refetch} retryLabel='Reload Scores'>
          Could not load this match&apos;s scores: {scores.error.message}
        </ErrorMessage>
      ) : null}

      {breakdown ? (
        <>
          <ScoreMeter label='Skills and experience fit' score={breakdown.semanticScore} reason={insight?.skillsReason} />
          <ScoreMeter
            label='Interest from similar job seekers'
            score={breakdown.collaborativeScore}
            reason={breakdown.collaborativeScore === null ? NO_ACTIVITY_SCORE_REASON : insight?.activityReason}
          />
          <ScoreMeter
            label='Preference fit'
            score={breakdown.preferenceFit?.score ?? null}
            reason={breakdown.preferenceFit ? describeFactors(breakdown.preferenceFit) : NO_PREFERENCE_FIT_REASON}
          />

          <div className='grid gap-4 sm:grid-cols-2'>
            <div className='space-y-2'>
              <p className='flex items-center gap-1.5 text-xs font-medium text-muted-foreground'>
                <CheckCircle2 className='size-3.5' aria-hidden='true' />
                Skills you bring
              </p>
              {breakdown.matchingSkills.length > 0 ? (
                <div className='flex flex-wrap gap-1.5'>
                  {breakdown.matchingSkills.map((skill) => (
                    <Badge key={skill} variant='strong'>
                      {skill}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className='text-xs text-muted-foreground'>None of this job&apos;s listed skills are on your profile yet.</p>
              )}
            </div>
            <div className='space-y-2'>
              <p className='flex items-center gap-1.5 text-xs font-medium text-muted-foreground'>
                <GraduationCap className='size-3.5' aria-hidden='true' />
                Skills to build
              </p>
              {breakdown.missingSkills.length > 0 ? (
                <div className='flex flex-wrap gap-1.5'>
                  {breakdown.missingSkills.map((skill) => (
                    <Badge key={skill} variant='outline'>
                      Add {skill}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className='text-xs text-muted-foreground'>You already list every skill this job asks for.</p>
              )}
            </div>
          </div>

          <MatchExplanationPanel state={explanation} currentScore={breakdown.hybridScore} />
        </>
      ) : null}
    </section>
  )
}
