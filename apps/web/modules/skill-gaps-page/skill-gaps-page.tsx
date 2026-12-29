'use client'

import { useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useQuery } from '@apollo/client/react'
import { Bookmark, PartyPopper, SearchX } from 'lucide-react'
import type { SkillGapSort } from '@angkop/shared'
import { EmptyState } from '@/components/common/empty-state'
import { PageHeader } from '@/components/page-header'
import { ErrorMessage } from '@/components/error-message'
import { PaginationControls } from '@/components/pagination-controls'
import { BrandLoader } from '@/components/brand-loader'
import { StepProgress } from '@/components/step-progress'
import { buttonVariants } from '@/components/ui/button'
import { useAddProfileSkill } from '@/hooks/use-add-profile-skill'
import { cn } from '@/lib/utils'
import { CourseSourcesNote } from './components/course-sources-note'
import { SkillGapCard } from './components/skill-gap-card'
import { SkillGapsSkeleton } from './components/skill-gaps-skeleton'
import { SkillGapsSummary } from './components/skill-gaps-summary'
import { SkillGapsToolbar } from './components/skill-gaps-toolbar'
import { DEFAULT_SORT, PAGE_SIZE } from './constants'
import { useSkillGapExplanations } from './hooks/use-skill-gap-explanations'
import { SKILL_GAPS_LOADING_STEPS, SKILL_GAPS_PROGRESS_QUERY, SKILL_GAPS_QUERY } from './queries'
import type { SelectedCourse, SkillGapsProgressQueryResult, SkillGapsQueryResult } from './types'

// Only needed once the user actually opens a course, not on every skill-gaps page load.
const CourseSheet = dynamic(() => import('./components/course-sheet').then((mod) => mod.CourseSheet), {
  ssr: false
})

// How long to wait before swapping the plain skeleton for the "Building your report"
// step-by-step animation. The report is Redis-cached server-side (see getOrSetSkillGaps),
// so a reload with nothing changed resolves almost instantly — showing the multi-step
// "recomputing" story for that case would be misleading. Only once the request runs past
// this threshold do we assume it's a genuine cache miss (a job was saved/unsaved, or skills
// changed) actually re-running the ML call, and switch to the more informative animation.
const RECOMPUTE_REVEAL_DELAY_MS = 400

export function SkillGapsPage() {
  const [selected, setSelected] = useState<SelectedCourse | null>(null)
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState<SkillGapSort>(DEFAULT_SORT)
  const [jobId, setJobId] = useState<string | null>(null)
  const [isRecomputing, setIsRecomputing] = useState(false)
  const { addSkill, pendingSkill } = useAddProfileSkill()

  const { data, previousData, loading, error, refetch } = useQuery<SkillGapsQueryResult>(SKILL_GAPS_QUERY, {
    variables: { page, pageSize: PAGE_SIZE, sortBy: sort, jobId },
    notifyOnNetworkStatusChange: true
  })
  const { data: progressData } = useQuery<SkillGapsProgressQueryResult>(SKILL_GAPS_PROGRESS_QUERY)

  // Paging, sorting or filtering keeps the last report on screen (dimmed) until the next arrives.
  const report = data ?? previousData
  const isInitialLoad = loading && !report
  const isRefreshing = loading && Boolean(report)

  useEffect(() => {
    if (!isInitialLoad) {
      setIsRecomputing(false)
      return
    }
    const timer = setTimeout(() => setIsRecomputing(true), RECOMPUTE_REVEAL_DELAY_MS)
    return () => clearTimeout(timer)
  }, [isInitialLoad])

  const gaps = useMemo(() => report?.skillGaps.items ?? [], [report])
  const pageSkills = useMemo(() => gaps.map((gap) => gap.skill), [gaps])
  const explanations = useSkillGapExplanations(pageSkills)
  const total = report?.skillGaps.total ?? 0
  const jobs = report?.skillGaps.jobs ?? []
  const savedJobCount = report?.savedJobCount ?? 0
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const selectedJob = jobId ? jobs.find((job) => job.id === jobId) : undefined

  // Adding the last skill on the last page leaves that page empty, so step back to the new last one.
  useEffect(() => {
    if (data && !loading && page > pageCount) setPage(pageCount)
  }, [data, loading, page, pageCount])

  function changeSort(next: SkillGapSort) {
    setSort(next)
    setPage(1)
  }

  function changeJobId(next: string | null) {
    setJobId(next)
    setPage(1)
  }

  return (
    <div>
      <PageHeader
        title='Skill Gap Report'
        description="The skills your saved jobs ask for that your profile doesn't list yet, ranked, with courses to learn each one."
      />

      {isInitialLoad ? (
        isRecomputing ? (
          <div className='rounded-lg border border-border p-5'>
            <div className='flex items-center gap-3'>
              <div className='min-w-0 flex-1'>
                <p className='text-sm font-medium text-foreground'>Building your skill gap report</p>
                <p className='text-xs text-muted-foreground'>Based on your saved jobs</p>
              </div>
              <BrandLoader size='sm' />
            </div>
            <div className='mt-5 border-t border-border pt-4'>
              <StepProgress steps={SKILL_GAPS_LOADING_STEPS} />
            </div>
          </div>
        ) : (
          <SkillGapsSkeleton />
        )
      ) : error && !report ? (
        <ErrorMessage onRetry={refetch} retryLabel='Reload Skill Gaps'>
          Could not load skill gaps: {error.message}
        </ErrorMessage>
      ) : savedJobCount === 0 ? (
        <EmptyState
          icon={Bookmark}
          title='Save a job to see your skill gaps'
          description='The report compares your profile with what your saved jobs require. Save a few jobs from your matches to get one.'
          action={
            <Link href='/matches' className={cn(buttonVariants({ size: 'sm' }))}>
              Browse Matches
            </Link>
          }
        />
      ) : total === 0 && !jobId ? (
        <EmptyState
          icon={PartyPopper}
          title='Your profile covers your saved jobs'
          description="Every skill your saved jobs ask for is already on your profile. Save more jobs to see what they'd need."
          action={
            <Link href='/applications' className={cn(buttonVariants({ size: 'sm' }))}>
              View Saved Jobs
            </Link>
          }
        />
      ) : (
        <div className='flex flex-col gap-5'>
          <SkillGapsSummary
            skillCount={total}
            savedJobCount={savedJobCount}
            jobsWithGapsCount={jobs.length}
            courseCount={report?.skillGaps.courseCount ?? 0}
            progress={progressData?.journey ?? null}
            isFiltered={Boolean(jobId)}
          />

          <SkillGapsToolbar
            jobs={jobs}
            jobId={jobId}
            sort={sort}
            onJobIdChange={changeJobId}
            onSortChange={changeSort}
          />

          {error ? (
            <ErrorMessage onRetry={refetch} retryLabel='Reload Skill Gaps'>
              Could not refresh skill gaps: {error.message}
            </ErrorMessage>
          ) : null}

          <div
            aria-busy={isRefreshing}
            className={cn('flex flex-col gap-3 transition-opacity', isRefreshing && 'opacity-60')}
          >
            {gaps.length === 0 ? (
              <EmptyState
                icon={SearchX}
                title='No skills to add for this job'
                description={`Your profile already lists everything ${selectedJob ? `${selectedJob.title} at ${selectedJob.company}` : 'this job'} asks for. Clear the filter to see the rest of your report.`}
              />
            ) : (
              gaps.map((gap, index) => (
                <SkillGapCard
                  key={gap.skill}
                  gap={gap}
                  rank={(page - 1) * PAGE_SIZE + index + 1}
                  savedJobCount={savedJobCount}
                  isAdding={pendingSkill === gap.skill}
                  explanation={explanations.bySkill.get(gap.skill)}
                  isExplaining={explanations.pendingSkills.has(gap.skill)}
                  onExplain={() => void explanations.explain(gap.skill)}
                  onSelectCourse={(course) => setSelected({ gap, course })}
                  // addSkill evicts skillGaps and journey, so the report and the progress count re-read on their own.
                  onAddToProfile={() => void addSkill(gap.skill)}
                />
              ))
            )}
          </div>

          <PaginationControls page={page} pageCount={pageCount} onChange={setPage} />

          <CourseSourcesNote />
        </div>
      )}

      <CourseSheet
        selected={selected}
        onSelectCourse={(course) => setSelected((current) => (current ? { ...current, course } : current))}
        onOpenChange={(open) => {
          if (!open) setSelected(null)
        }}
      />
    </div>
  )
}
