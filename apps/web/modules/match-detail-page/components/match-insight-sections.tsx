'use client'

import { useQuery } from '@apollo/client/react'
import { BarChart3, SlidersHorizontal, Users } from 'lucide-react'
import { PREFERENCE_FACTOR_LABELS, type JobMatchBreakdown, type MatchExplanation } from '@angkop/shared'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Badge } from '@/components/ui/badge'
import { ErrorMessage } from '@/components/error-message'
import { variantForScore } from '@/components/match-score-badge'
import { SkillsComparison } from '@/components/skills-comparison'
import { Skeleton } from '@/components/ui/skeleton'
import { MatchExplanationPanel } from '@/components/match-explanation-panel'
import { useMatchExplanation } from '@/hooks/use-match-explanation'
import {
  JOB_MATCH_BREAKDOWN_QUERY,
  NO_ACTIVITY_SCORE_REASON,
  NO_PREFERENCE_FIT_REASON,
  type JobMatchBreakdownQueryResult
} from '@/lib/job-match-insight'
import { Heading, Text } from '@/components/common/typography'

function formatPercent(share: number): string {
  return `${Math.round(share * 100)}%`
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-display text-base font-medium tabular-nums text-foreground">{value}</p>
      <Text variant="micro">{label}</Text>
    </div>
  )
}

function ReasonAccordionItem({
  value,
  icon: Icon,
  label,
  reason,
  score,
  metrics
}: {
  value: string
  icon: typeof BarChart3
  label: string
  reason?: string
  // Null when there was nothing to score.
  score: number | null
  metrics: { label: string; value: string }[]
}) {
  return (
    <AccordionItem value={value}>
      <AccordionTrigger>
        <span className="flex items-center gap-2 text-foreground">
          <Icon className="size-4 shrink-0 text-primary" />
          {label}
        </span>
        {score === null ? (
          <Badge variant="outline">No score yet</Badge>
        ) : (
          <Badge variant={variantForScore(score)} className="font-display tabular-nums">
            {formatPercent(score)}
          </Badge>
        )}
      </AccordionTrigger>
      <AccordionContent>
        {reason ? <p className="text-xs leading-relaxed text-muted-foreground">{reason}</p> : null}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {metrics.map((metric) => (
            <Metric key={metric.label} label={metric.label} value={metric.value} />
          ))}
        </div>
      </AccordionContent>
    </AccordionItem>
  )
}

function BreakdownBody({
  breakdown,
  insight
}: {
  breakdown: JobMatchBreakdown
  insight: MatchExplanation | null
}) {
  return (
    <div className="space-y-8">
      <div>
        <Heading as="h3" variant="subsection" className="mb-3 text-muted-foreground">
          Why this percentage
        </Heading>
        <Accordion type="multiple" className="rounded-lg border border-border px-4">
          <ReasonAccordionItem
            value="skills"
            icon={BarChart3}
            label="Skills & experience fit"
            reason={insight?.skillsReason}
            score={breakdown.semanticScore}
            metrics={[
              { label: 'Required skills', value: String(breakdown.requiredSkillsCount) },
              { label: 'You matched', value: String(breakdown.matchingSkills.length) },
              { label: 'Worth growing', value: String(breakdown.missingSkills.length) }
            ]}
          />
          <ReasonAccordionItem
            value="activity"
            icon={Users}
            label="Interest from similar seekers"
            reason={breakdown.collaborativeScore === null ? NO_ACTIVITY_SCORE_REASON : insight?.activityReason}
            score={breakdown.collaborativeScore}
            metrics={[
              {
                label: 'Your activity logged',
                value: `${breakdown.interactionCount} action${breakdown.interactionCount === 1 ? '' : 's'}`
              },
              { label: 'Weight in overall score', value: formatPercent(breakdown.collaborativeWeight) }
            ]}
          />
          <ReasonAccordionItem
            value="preferences"
            icon={SlidersHorizontal}
            label="Preference fit"
            reason={
              breakdown.preferenceFit
                ? 'How this job compares with the preferences on your profile.'
                : NO_PREFERENCE_FIT_REASON
            }
            score={breakdown.preferenceFit?.score ?? null}
            metrics={[
              ...(breakdown.preferenceFit?.factors ?? []).map(({ factor, score }) => ({
                label: PREFERENCE_FACTOR_LABELS[factor],
                value: formatPercent(score)
              })),
              { label: 'Weight in overall score', value: formatPercent(breakdown.preferenceWeight) }
            ]}
          />
        </Accordion>
      </div>

      <SkillsComparison matching={breakdown.matchingSkills} growing={breakdown.missingSkills} />
    </div>
  )
}

export function MatchInsightSections({ jobId }: { jobId: string }) {
  const breakdown = useQuery<JobMatchBreakdownQueryResult>(JOB_MATCH_BREAKDOWN_QUERY, {
    variables: { jobId },
    fetchPolicy: 'cache-and-network'
  })
  const explanation = useMatchExplanation(jobId)

  return (
    <section aria-labelledby="match-insight-heading">
      <Heading id="match-insight-heading" variant="title" className="mb-4">
        Why this is a match
      </Heading>

      {breakdown.loading && !breakdown.data ? <Skeleton className="h-40 w-full rounded-lg" /> : null}
      {breakdown.error && !breakdown.data ? (
        <ErrorMessage onRetry={breakdown.refetch} retryLabel="Reload Scores">
          Could not load this match&apos;s scores: {breakdown.error.message}
        </ErrorMessage>
      ) : null}

      {breakdown.data ? (
        <div className="space-y-8">
          <MatchExplanationPanel state={explanation} currentScore={breakdown.data.jobMatchBreakdown.hybridScore} />
          <BreakdownBody breakdown={breakdown.data.jobMatchBreakdown} insight={explanation.explanation} />
        </div>
      ) : null}
    </section>
  )
}
