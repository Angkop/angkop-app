'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@apollo/client/react'
import {
  AlertTriangle,
  BarChart3,
  Building2,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Maximize2,
  Minimize2,
  Target,
  Users
} from 'lucide-react'
import type { SavedJob } from '@angkop/shared'
import { useFormatter, useTranslations } from 'next-intl'
import {
  JOB_MATCH_INSIGHT_QUERY,
  MATCH_INSIGHT_LOADING_STEP_KEYS,
  type JobMatchInsightQueryResult
} from '@/lib/job-match-insight'
import { formatMatchPercent, formatShortDate } from '@/lib/format'
import { useErrorDescription } from '@/hooks/use-error-description'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  Dialog,
  DialogContent,
  DialogHeader
} from '@/components/ui/dialog'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { ErrorMessage } from '@/components/error-message'
import { BrandLoader } from '@/components/brand-loader'
import { StepProgress } from '@/components/step-progress'
import { cn } from '@/lib/utils'
import { variantForScore } from '@/components/match-score-badge'
import { Text } from '@/components/common/typography'

function ScoreMeter({ label, score }: { label: string; score: number }) {
  const formatter = useFormatter()
  const percent = Math.round(score * 100)
  const variant = variantForScore(score)
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="font-medium text-foreground">{label}</span>
        <span className="text-muted-foreground">{formatMatchPercent(formatter, score)}</span>
      </div>
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <div
          className={cn(
            'h-full rounded-full',
            variant === 'strong' ? 'bg-match-strong' : variant === 'partial' ? 'bg-match-partial' : 'bg-match-weak'
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-display text-base font-medium tabular-nums text-foreground">{value}</p>
      <Text variant="micro">{label}</Text>
    </div>
  )
}

function SkillChips({ skills, tone }: { skills: string[]; tone: 'match' | 'growth' }) {
  const translate = useTranslations('applications.insight')
  if (skills.length === 0) return <p className="text-xs text-muted-foreground">{translate('noneFound')}</p>
  return (
    <div className="flex flex-wrap gap-1.5">
      {skills.map((skill) => (
        <Badge key={skill} variant={tone === 'match' ? 'strong' : 'outline'}>
          {skill}
        </Badge>
      ))}
    </div>
  )
}

export function ApplicationInsightDialog({
  open,
  onOpenChange,
  savedJob
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  savedJob: SavedJob
}) {
  const translate = useTranslations()
  const formatter = useFormatter()
  const describeError = useErrorDescription()
  const loadingSteps = useMemo(
    () => MATCH_INSIGHT_LOADING_STEP_KEYS.map((key) => translate(`matches.insight.loadingSteps.${key}`)),
    [translate]
  )
  const [expanded, setExpanded] = useState(true)
  const { data, loading, error, refetch } = useQuery<JobMatchInsightQueryResult>(JOB_MATCH_INSIGHT_QUERY, {
    variables: { jobId: savedJob.job.id },
    skip: !open
  })

  const insight = data?.jobMatchInsight

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md" className={cn(expanded && 'max-h-[90vh] max-w-5xl')}>
        <DialogHeader
          title={translate('applications.insight.title')}
          description={
            <>
              {savedJob.job.title} · {savedJob.job.company}
            </>
          }
          actions={
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={
                    expanded ? translate('applications.insight.shrink') : translate('applications.insight.enlarge')
                  }
                  onClick={() => setExpanded((value) => !value)}
                >
                  {expanded ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="left">
                {expanded ? translate('applications.insight.shrink') : translate('applications.insight.enlarge')}
              </TooltipContent>
            </Tooltip>
          }
        />

        {loading ? (
          <div className="rounded-lg border border-border p-5">
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">{savedJob.job.title}</p>
                <p className="text-xs text-muted-foreground">{translate('matches.insight.analyzing')}</p>
              </div>
              <BrandLoader size="sm" />
            </div>
            <div className="mt-5 border-t border-border pt-4">
              <StepProgress steps={loadingSteps} />
            </div>
          </div>
        ) : null}

        {error ? (
          <div className="flex flex-col items-center gap-3 rounded-lg border border-border p-8 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertTriangle className="size-5" />
            </span>
            <ErrorMessage onRetry={refetch} retryLabel={translate('matches.insight.reload')}>
              {translate('matches.insight.loadFailed')} {describeError(error)}
            </ErrorMessage>
          </div>
        ) : null}

        {!loading && !error && insight ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="space-y-4">
                <p className="text-sm font-medium text-muted-foreground">{translate('applications.insight.jobSnapshot')}</p>
                <div className="rounded-lg border border-border p-4">
                  <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <Building2 className="size-3.5 shrink-0 text-muted-foreground" />
                    {savedJob.job.company}
                  </div>
                  <p className="mt-1 text-sm text-foreground">{savedJob.job.title}</p>
                  {savedJob.job.sourceName ? (
                    <Badge variant="outline" className="mt-2">
                      {savedJob.job.sourceName}
                    </Badge>
                  ) : null}

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {savedJob.job.requiredSkills.map((skill) => (
                      <Badge key={skill}>{skill}</Badge>
                    ))}
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <dt className="text-muted-foreground">{translate('applications.insight.status')}</dt>
                      <dd className="mt-0.5 font-medium text-foreground">
                        {translate(`options.applicationStatuses.${savedJob.status}`)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">{translate('applications.insight.saved')}</dt>
                      <dd className="mt-0.5 font-medium text-foreground">
                        {formatShortDate(formatter, savedJob.createdAt)}
                      </dd>
                    </div>
                    {savedJob.interviewDate ? (
                      <div>
                        <dt className="text-muted-foreground">
                          {translate('applications.insight.interviewDate')}
                        </dt>
                        <dd className="mt-0.5 font-medium text-foreground">
                          {formatShortDate(formatter, savedJob.interviewDate)}
                        </dd>
                      </div>
                    ) : null}
                    {savedJob.tags.length > 0 ? (
                      <div className="col-span-2">
                        <dt className="text-muted-foreground">{translate('applications.insight.tags')}</dt>
                        <dd className="mt-1 flex flex-wrap gap-1.5">
                          {savedJob.tags.map((tag) => (
                            <Badge key={tag} variant="secondary">
                              {tag}
                            </Badge>
                          ))}
                        </dd>
                      </div>
                    ) : null}
                  </dl>

                  <Link
                    href={`/listings/${savedJob.job.id}`}
                    className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                  >
                    {translate('applications.insight.viewListing')}
                    <ExternalLink className="size-3.5" />
                  </Link>
                </div>
              </div>

              <div className="space-y-4">
                <p className="text-sm font-medium text-muted-foreground">{translate('applications.insight.breakdown')}</p>

                <div className="flex items-center gap-3 border-b border-border pb-4">
                  <Target className="size-5 shrink-0 text-primary" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground">{translate('applications.insight.overall')}</p>
                    <p className="text-xs text-muted-foreground">
                      {translate(`options.matchLabels.${variantForScore(insight.hybridScore)}`)}
                    </p>
                  </div>
                  <Badge variant={variantForScore(insight.hybridScore)} className="font-display text-sm tabular-nums">
                    {formatMatchPercent(formatter, insight.hybridScore)}
                  </Badge>
                </div>

                <Accordion type="multiple" className="rounded-lg border border-border px-4">
                  <AccordionItem value="skills">
                    <AccordionTrigger>
                      <span className="flex items-center gap-2 text-foreground">
                        <BarChart3 className="size-4 shrink-0 text-primary" />
                        {translate('matches.insight.skillsFit')}
                      </span>
                      <Badge variant={variantForScore(insight.semanticScore)} className="font-display tabular-nums">
                        {formatMatchPercent(formatter, insight.semanticScore)}
                      </Badge>
                    </AccordionTrigger>
                    <AccordionContent className="space-y-3">
                      <ScoreMeter label={translate('matches.insight.skillsFit')} score={insight.semanticScore} />
                      <p className="text-xs leading-relaxed text-muted-foreground">{insight.skillsReason}</p>
                      <div className="grid grid-cols-3 gap-2">
                        <Metric
                          label={translate('matches.insight.requiredSkills')}
                          value={formatter.number(insight.requiredSkillsCount)}
                        />
                        <Metric
                          label={translate('matches.insight.youMatched')}
                          value={formatter.number(insight.matchingSkills.length)}
                        />
                        <Metric
                          label={translate('matches.insight.worthGrowing')}
                          value={formatter.number(insight.missingSkills.length)}
                        />
                      </div>
                    </AccordionContent>
                  </AccordionItem>

                  <AccordionItem value="activity">
                    <AccordionTrigger>
                      <span className="flex items-center gap-2 text-foreground">
                        <Users className="size-4 shrink-0 text-primary" />
                        {translate('matches.insight.similarSeekers')}
                      </span>
                      <Badge variant={variantForScore(insight.collaborativeScore)} className="font-display tabular-nums">
                        {formatMatchPercent(formatter, insight.collaborativeScore)}
                      </Badge>
                    </AccordionTrigger>
                    <AccordionContent className="space-y-3">
                      <ScoreMeter
                        label={translate('matches.insight.similarSeekers')}
                        score={insight.collaborativeScore}
                      />
                      <p className="text-xs leading-relaxed text-muted-foreground">{insight.activityReason}</p>
                      <div className="grid grid-cols-2 gap-2">
                        <Metric
                          label={translate('matches.insight.activityLogged')}
                          value={translate('matches.insight.actionCount', { count: insight.interactionCount })}
                        />
                        <Metric
                          label={translate('matches.insight.overallWeight')}
                          value={formatMatchPercent(formatter, insight.collaborativeWeight)}
                        />
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <CheckCircle2 className="size-3.5" />
                      {translate('applications.insight.matchingSkills')}
                    </p>
                    <SkillChips skills={insight.matchingSkills} tone="match" />
                  </div>
                  <div>
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <GraduationCap className="size-3.5" />
                      {translate('applications.insight.skillsToGrow')}
                    </p>
                    <SkillChips skills={insight.missingSkills} tone="growth" />
                  </div>
                </div>
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-muted-foreground">{translate('applications.insight.aiInsight')}</p>
              <p className="rounded-lg border border-border p-4 text-sm leading-relaxed text-foreground">
                {insight.explanation}
              </p>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
