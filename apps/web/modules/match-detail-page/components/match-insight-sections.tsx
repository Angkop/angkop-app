'use client'

import { useQuery } from '@apollo/client/react'
import { AlertTriangle, BarChart3, Users } from 'lucide-react'
import type { MatchInsight } from '@angkop/shared'
import { useMemo } from 'react'
import { useFormatter, useTranslations } from 'next-intl'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Badge } from '@/components/ui/badge'
import { BrandLoader } from '@/components/brand-loader'
import { ErrorMessage } from '@/components/error-message'
import { variantForScore } from '@/components/match-score-badge'
import { SkillsComparison } from '@/components/skills-comparison'
import { StepProgress } from '@/components/step-progress'
import {
  JOB_MATCH_INSIGHT_QUERY,
  MATCH_INSIGHT_LOADING_STEP_KEYS,
  type JobMatchInsightQueryResult
} from '@/lib/job-match-insight'
import { Heading, Text } from '@/components/common/typography'
import { useErrorDescription } from '@/hooks/use-error-description'
import { formatMatchPercent } from '@/lib/format'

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
  reason: string
  score: number
  metrics: { label: string; value: string }[]
}) {
  const formatter = useFormatter()

  return (
    <AccordionItem value={value}>
      <AccordionTrigger>
        <span className="flex items-center gap-2 text-foreground">
          <Icon className="size-4 shrink-0 text-primary" />
          {label}
        </span>
        <Badge variant={variantForScore(score)} className="font-display tabular-nums">
          {formatMatchPercent(formatter, score)}
        </Badge>
      </AccordionTrigger>
      <AccordionContent>
        <p className="text-xs leading-relaxed text-muted-foreground">{reason}</p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {metrics.map((metric) => (
            <Metric key={metric.label} label={metric.label} value={metric.value} />
          ))}
        </div>
      </AccordionContent>
    </AccordionItem>
  )
}

function InsightBody({ insight }: { insight: MatchInsight }) {
  const translate = useTranslations('matches.insight')
  const formatter = useFormatter()

  return (
    <div className="space-y-8">
      <p className="rounded-lg border border-border p-4 text-sm leading-relaxed text-foreground">
        {insight.explanation}
      </p>

      <div>
        <Heading as="h3" variant="subsection" className="mb-3 text-muted-foreground">
          {translate('whyThisPercentage')}
        </Heading>
        <Accordion type="multiple" className="rounded-lg border border-border px-4">
          <ReasonAccordionItem
            value="skills"
            icon={BarChart3}
            label={translate('skillsFit')}
            reason={insight.skillsReason}
            score={insight.semanticScore}
            metrics={[
              { label: translate('requiredSkills'), value: formatter.number(insight.requiredSkillsCount) },
              { label: translate('youMatched'), value: formatter.number(insight.matchingSkills.length) },
              { label: translate('worthGrowing'), value: formatter.number(insight.missingSkills.length) }
            ]}
          />
          <ReasonAccordionItem
            value="activity"
            icon={Users}
            label={translate('similarSeekers')}
            reason={insight.activityReason}
            score={insight.collaborativeScore}
            metrics={[
              {
                label: translate('activityLogged'),
                value: translate('actionCount', { count: insight.interactionCount })
              },
              {
                label: translate('overallWeight'),
                value: formatMatchPercent(formatter, insight.collaborativeWeight)
              }
            ]}
          />
        </Accordion>
      </div>

      <SkillsComparison matching={insight.matchingSkills} growing={insight.missingSkills} />
    </div>
  )
}

export function MatchInsightSections({ jobId, jobTitle }: { jobId: string; jobTitle: string }) {
  const translate = useTranslations('matches.insight')
  const describeError = useErrorDescription()
  const loadingSteps = useMemo(
    () => MATCH_INSIGHT_LOADING_STEP_KEYS.map((key) => translate(`loadingSteps.${key}`)),
    [translate]
  )
  const { data, loading, error, refetch } = useQuery<JobMatchInsightQueryResult>(JOB_MATCH_INSIGHT_QUERY, {
    variables: { jobId }
  })

  return (
    <section aria-labelledby="match-insight-heading">
      <Heading id="match-insight-heading" variant="title" className="mb-4">
        {translate('heading')}
      </Heading>

      {loading && !data ? (
        <div className="rounded-lg border border-border p-5">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{jobTitle}</p>
              <p className="text-xs text-muted-foreground">{translate('analyzing')}</p>
            </div>
            <BrandLoader size="sm" />
          </div>
          <div className="mt-5 border-t border-border pt-4">
            <StepProgress steps={loadingSteps} />
          </div>
        </div>
      ) : null}

      {error && !data ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-border p-8 text-center">
          <span className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertTriangle className="size-5" />
          </span>
          <ErrorMessage onRetry={refetch} retryLabel={translate('reload')}>
            {translate('loadFailed')} {describeError(error)}
          </ErrorMessage>
        </div>
      ) : null}

      {data ? <InsightBody insight={data.jobMatchInsight} /> : null}
    </section>
  )
}
