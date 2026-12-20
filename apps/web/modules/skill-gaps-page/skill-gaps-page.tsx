'use client'

import { useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { useQuery } from '@apollo/client/react'
import type { Course } from '@angkop/shared'
import { useTranslations } from 'next-intl'
import { PageHeader } from '@/components/page-header'
import { ErrorMessage } from '@/components/error-message'
import { PaginationControls } from '@/components/pagination-controls'
import { BrandLoader } from '@/components/brand-loader'
import { StepProgress } from '@/components/step-progress'
import { SkillGapCard } from './components/skill-gap-card'
import { SkillGapsSkeleton } from './components/skill-gaps-skeleton'
import { PAGE_SIZE } from './constants'
import { SKILL_GAPS_LOADING_STEP_KEYS, SKILL_GAPS_QUERY } from './queries'
import type { SkillGapsQueryResult } from './types'
import { useErrorDescription } from '@/hooks/use-error-description'

// Only needed once the user actually clicks into a specific skill gap, not on every
// skill-gaps page load.
const CourseDetailDialog = dynamic(
  () => import('./components/course-detail-dialog').then((mod) => mod.CourseDetailDialog),
  { ssr: false }
)

// How long to wait before swapping the plain skeleton for the "Building your report"
// step-by-step animation. The report is Redis-cached server-side (see getOrSetSkillGaps),
// so a reload with nothing changed resolves almost instantly — showing the multi-step
// "recomputing" story for that case would be misleading. Only once the request runs past
// this threshold do we assume it's a genuine cache miss (a job was saved/unsaved, or skills
// changed) actually re-running the ML call, and switch to the more informative animation.
const RECOMPUTE_REVEAL_DELAY_MS = 400

export function SkillGapsPage() {
  const translate = useTranslations('skillGaps')
  const describeError = useErrorDescription()
  const loadingSteps = useMemo(
    () => SKILL_GAPS_LOADING_STEP_KEYS.map((key) => translate(`loadingSteps.${key}`)),
    [translate]
  )
  const [selected, setSelected] = useState<{ course: Course; skill: string } | null>(null)
  const [page, setPage] = useState(1)
  const [isRecomputing, setIsRecomputing] = useState(false)

  const { data, loading, error, refetch } = useQuery<SkillGapsQueryResult>(SKILL_GAPS_QUERY, {
    variables: { page, pageSize: PAGE_SIZE },
    notifyOnNetworkStatusChange: true
  })

  const isInitialLoad = loading && !data

  useEffect(() => {
    if (!isInitialLoad) {
      setIsRecomputing(false)
      return
    }
    const timer = setTimeout(() => setIsRecomputing(true), RECOMPUTE_REVEAL_DELAY_MS)
    return () => clearTimeout(timer)
  }, [isInitialLoad])

  const gaps = data?.skillGaps.items ?? []
  const total = data?.skillGaps.total ?? 0
  const savedJobCount = data?.savedJobCount ?? 0
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div>
      <PageHeader
        title={translate('title')}
        description={translate('description')}
      />

      {isInitialLoad ? (
        isRecomputing ? (
          <div className="rounded-lg border border-border p-5">
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground">{translate('building')}</p>
                <p className="text-xs text-muted-foreground">{translate('basedOnSavedJobs')}</p>
              </div>
              <BrandLoader size="sm" />
            </div>
            <div className="mt-5 border-t border-border pt-4">
              <StepProgress steps={loadingSteps} />
            </div>
          </div>
        ) : (
          <SkillGapsSkeleton />
        )
      ) : error ? (
        <ErrorMessage onRetry={refetch} retryLabel={translate('reload')}>
          {translate('loadFailed')} {describeError(error)}
        </ErrorMessage>
      ) : savedJobCount === 0 ? (
        <p className="text-sm text-muted-foreground">
          {translate('noSavedJobs')}
        </p>
      ) : gaps.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {translate('noGaps')}
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {gaps.map((gap) => (
            <SkillGapCard
              key={gap.skill}
              gap={gap}
              onSelectCourse={(course, skill) => setSelected({ course, skill })}
            />
          ))}

          <PaginationControls page={page} pageCount={pageCount} onChange={setPage} />
        </div>
      )}

      <CourseDetailDialog
        course={selected?.course ?? null}
        skill={selected?.skill ?? null}
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null)
        }}
      />
    </div>
  )
}
