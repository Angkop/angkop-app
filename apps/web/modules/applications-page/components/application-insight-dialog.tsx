'use client'

import { useState } from 'react'
import moment from 'moment-timezone'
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
import { APPLICATION_STATUS_LABELS, getMatchLabel, type SavedJob } from '@angkop/shared'
import {
  JOB_MATCH_BREAKDOWN_QUERY,
  JOB_MATCH_INSIGHT_QUERY,
  MATCH_INSIGHT_LOADING_STEPS,
  type JobMatchBreakdownQueryResult,
  type JobMatchInsightQueryResult
} from '@/lib/job-match-insight'
import { DATE_FORMAT, MANILA_TIMEZONE } from '@/constants/date'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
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
  const percent = Math.round(score * 100)
  const variant = variantForScore(score)
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="font-medium text-foreground">{label}</span>
        <span className="text-muted-foreground">{percent}%</span>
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
  if (skills.length === 0) return <p className="text-xs text-muted-foreground">None found.</p>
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
  const [expanded, setExpanded] = useState(true)
  const { data, loading, error, refetch } = useQuery<JobMatchInsightQueryResult>(JOB_MATCH_INSIGHT_QUERY, {
    variables: { jobId: savedJob.job.id },
    skip: !open
  })

  const insight = data?.jobMatchInsight
  const scores = useQuery<JobMatchBreakdownQueryResult>(JOB_MATCH_BREAKDOWN_QUERY, {
    variables: { jobId: savedJob.job.id },
    fetchPolicy: 'cache-and-network',
    skip: !open
  })
  const breakdown = scores.data?.jobMatchBreakdown

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md" className={cn(expanded && 'max-h-[90vh] max-w-5xl')}>
        <DialogHeader
          title="How this job matches you"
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
                  aria-label={expanded ? 'Shrink dialog' : 'Enlarge dialog'}
                  onClick={() => setExpanded((value) => !value)}
                >
                  {expanded ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="left">{expanded ? 'Shrink dialog' : 'Enlarge dialog'}</TooltipContent>
            </Tooltip>
          }
        />

        {scores.loading && !breakdown ? <Skeleton className="h-64 w-full rounded-lg" /> : null}

        {scores.error && !breakdown ? (
          <ErrorMessage onRetry={scores.refetch} retryLabel="Reload Scores">
            Could not load this match&apos;s scores: {scores.error.message}
          </ErrorMessage>
        ) : null}

        {breakdown ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="space-y-4">
                <p className="text-sm font-medium text-muted-foreground">Job snapshot</p>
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
                      <dt className="text-muted-foreground">Status</dt>
                      <dd className="mt-0.5 font-medium text-foreground">
                        {APPLICATION_STATUS_LABELS[savedJob.status]}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Saved</dt>
                      <dd className="mt-0.5 font-medium text-foreground">
                        {moment(savedJob.createdAt).tz(MANILA_TIMEZONE).format(DATE_FORMAT)}
                      </dd>
                    </div>
                    {savedJob.interviewDate ? (
                      <div>
                        <dt className="text-muted-foreground">Interview date</dt>
                        <dd className="mt-0.5 font-medium text-foreground">
                          {moment(savedJob.interviewDate).tz(MANILA_TIMEZONE).format(DATE_FORMAT)}
                        </dd>
                      </div>
                    ) : null}
                    {savedJob.tags.length > 0 ? (
                      <div className="col-span-2">
                        <dt className="text-muted-foreground">Tags</dt>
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
                    View full listing
                    <ExternalLink className="size-3.5" />
                  </Link>
                </div>
              </div>

              <div className="space-y-4">
                <p className="text-sm font-medium text-muted-foreground">Match breakdown</p>

                <div className="flex items-center gap-3 border-b border-border pb-4">
                  <Target className="size-5 shrink-0 text-primary" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground">Overall match</p>
                    <p className="text-xs text-muted-foreground">{getMatchLabel(breakdown.hybridScore)}</p>
                  </div>
                  <Badge variant={variantForScore(breakdown.hybridScore)} className="font-display text-sm tabular-nums">
                    {Math.round(breakdown.hybridScore * 100)}%
                  </Badge>
                </div>

                <Accordion type="multiple" className="rounded-lg border border-border px-4">
                  <AccordionItem value="skills">
                    <AccordionTrigger>
                      <span className="flex items-center gap-2 text-foreground">
                        <BarChart3 className="size-4 shrink-0 text-primary" />
                        Skills & experience fit
                      </span>
                      <Badge variant={variantForScore(breakdown.semanticScore)} className="font-display tabular-nums">
                        {Math.round(breakdown.semanticScore * 100)}%
                      </Badge>
                    </AccordionTrigger>
                    <AccordionContent className="space-y-3">
                      <ScoreMeter label="Skills & experience fit" score={breakdown.semanticScore} />
                      <p className="text-xs leading-relaxed text-muted-foreground">{insight?.skillsReason}</p>
                      <div className="grid grid-cols-3 gap-2">
                        <Metric label="Required skills" value={String(breakdown.requiredSkillsCount)} />
                        <Metric label="You matched" value={String(breakdown.matchingSkills.length)} />
                        <Metric label="Worth growing" value={String(breakdown.missingSkills.length)} />
                      </div>
                    </AccordionContent>
                  </AccordionItem>

                  <AccordionItem value="activity">
                    <AccordionTrigger>
                      <span className="flex items-center gap-2 text-foreground">
                        <Users className="size-4 shrink-0 text-primary" />
                        Interest from similar seekers
                      </span>
                      <Badge variant={variantForScore(breakdown.collaborativeScore)} className="font-display tabular-nums">
                        {Math.round(breakdown.collaborativeScore * 100)}%
                      </Badge>
                    </AccordionTrigger>
                    <AccordionContent className="space-y-3">
                      <ScoreMeter label="Interest from similar seekers" score={breakdown.collaborativeScore} />
                      <p className="text-xs leading-relaxed text-muted-foreground">{insight?.activityReason}</p>
                      <div className="grid grid-cols-2 gap-2">
                        <Metric
                          label="Your activity logged"
                          value={`${breakdown.interactionCount} action${breakdown.interactionCount === 1 ? '' : 's'}`}
                        />
                        <Metric
                          label="Weight in overall score"
                          value={`${Math.round(breakdown.collaborativeWeight * 100)}%`}
                        />
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <CheckCircle2 className="size-3.5" />
                      Matching skills
                    </p>
                    <SkillChips skills={breakdown.matchingSkills} tone="match" />
                  </div>
                  <div>
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <GraduationCap className="size-3.5" />
                      Skills to grow
                    </p>
                    <SkillChips skills={breakdown.missingSkills} tone="growth" />
                  </div>
                </div>
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-muted-foreground">AI insight</p>
              {loading ? (
                <div className="rounded-lg border border-border p-5">
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{savedJob.job.title}</p>
                      <p className="text-xs text-muted-foreground">Analyzing this match</p>
                    </div>
                    <BrandLoader size="sm" />
                  </div>
                  <div className="mt-5 border-t border-border pt-4">
                    <StepProgress steps={MATCH_INSIGHT_LOADING_STEPS} />
                  </div>
                </div>
              ) : null}

              {error ? (
                <div className="flex flex-col items-center gap-3 rounded-lg border border-border p-8 text-center">
                  <span className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                    <AlertTriangle className="size-5" />
                  </span>
                  <ErrorMessage onRetry={refetch} retryLabel="Reload Insight">
                    Could not load this match&apos;s insight: {error.message}
                  </ErrorMessage>
                </div>
              ) : null}
              {insight ? (
                <p className="rounded-lg border border-border p-4 text-sm leading-relaxed text-foreground">
                  {insight.explanation}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
