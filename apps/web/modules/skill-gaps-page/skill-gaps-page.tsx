'use client'

import { useEffect, useState } from 'react'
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
import { useUrlFilters } from '@/hooks/use-url-filters'
import { cn } from '@/lib/utils'
import { GAP_LIST_CLASS_NAME, SkillGapRow } from './components/skill-gap-row'
import { SkillGapsSkeleton } from './components/skill-gaps-skeleton'
import { SkillGapsToolbar } from './components/skill-gaps-toolbar'
import { DEFAULT_SORT, PAGE_SIZE, isSkillGapSort } from './constants'
import { reportSummary } from './lib/report-summary'
import { SKILL_GAPS_LOADING_STEPS, SKILL_GAPS_PROGRESS_QUERY, SKILL_GAPS_QUERY } from './queries'
import type { SkillGapsProgressQueryResult, SkillGapsQueryResult } from './types'

// How long to wait before swapping the plain skeleton for the "Building your report"
// step-by-step animation. The report is Redis-cached server-side (see getOrSetSkillGaps),
// so a reload with nothing changed resolves almost instantly — showing the multi-step
// "recomputing" story for that case would be misleading. Only once the request runs past
// this threshold do we assume it's a genuine cache miss (a job was saved/unsaved, or skills
// changed) actually re-running the ML call, and switch to the more informative animation.
const RECOMPUTE_REVEAL_DELAY_MS = 400

export function SkillGapsPage() {
  // Page, sort and job filter live in the URL, so they are still there on the way back from a skill.
  const { page, getParam, setFilter, goToPage } = useUrlFilters()
  const sortParam = getParam('sort')
  const sort: SkillGapSort = isSkillGapSort(sortParam) ? sortParam : DEFAULT_SORT
  const jobId = getParam('job') || null
  const [isRecomputing, setIsRecomputing] = useState(false)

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

  const gaps = report?.skillGaps.items ?? []
  const total = report?.skillGaps.total ?? 0
  const jobs = report?.skillGaps.jobs ?? []
  const savedJobCount = report?.savedJobCount ?? 0
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))
  // False for the two empty states, where there is nothing to filter or sort.
  const hasReport = savedJobCount > 0 && (total > 0 || Boolean(jobId))
  const selectedJob = jobId ? jobs.find((job) => job.id === jobId) : undefined

  // Adding the last skill on the last page leaves that page empty, so step back to the new last one.
  useEffect(() => {
    if (data && !loading && page > pageCount) goToPage(pageCount)
  }, [data, loading, page, pageCount, goToPage])

  return (
    <div>
      <PageHeader
        title='Skill Gap Report'
        description={
          hasReport
            ? reportSummary({
                skillCount: total,
                courseCount: report?.skillGaps.courseCount ?? 0,
                savedJobCount,
                selectedJob,
                progress: progressData?.journey
              })
            : "Skills your saved jobs ask for that your profile doesn't list yet."
        }
        actions={
          hasReport ? (
            <SkillGapsToolbar
              jobs={jobs}
              jobId={jobId}
              sort={sort}
              onJobIdChange={(next) => setFilter('job', next ?? undefined)}
              onSortChange={(next) => setFilter('sort', next === DEFAULT_SORT ? undefined : next)}
            />
          ) : null
        }
      />

      {isInitialLoad ? (
        isRecomputing ? (
          <div className='max-w-md'>
            <div className='flex items-center gap-3'>
              <div className='min-w-0 flex-1'>
                <p className='text-sm font-medium text-foreground'>Building your skill gap report</p>
                <p className='text-xs text-muted-foreground'>Based on your saved jobs</p>
              </div>
              <BrandLoader size='sm' />
            </div>
            <div className='mt-5'>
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
        <div className='flex flex-col gap-8'>
          {error ? (
            <ErrorMessage onRetry={refetch} retryLabel='Reload Skill Gaps'>
              Could not refresh skill gaps: {error.message}
            </ErrorMessage>
          ) : null}

          {gaps.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title='No skills to add for this job'
              description={`Your profile already lists everything ${selectedJob ? `${selectedJob.title} at ${selectedJob.company}` : 'this job'} asks for. Clear the filter to see the rest of your report.`}
            />
          ) : (
            <ul
              aria-busy={isRefreshing}
              className={cn(GAP_LIST_CLASS_NAME, 'transition-opacity', isRefreshing && 'opacity-60')}
            >
              {gaps.map((gap, index) => (
                <SkillGapRow
                  key={gap.skill}
                  gap={gap}
                  rank={(page - 1) * PAGE_SIZE + index + 1}
                  savedJobCount={savedJobCount}
                />
              ))}
            </ul>
          )}

          <PaginationControls page={page} pageCount={pageCount} onChange={goToPage} />
        </div>
      )}
    </div>
  )
}
