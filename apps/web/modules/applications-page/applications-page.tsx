'use client'

import { useState } from 'react'
import { SearchX } from 'lucide-react'
import dynamic from 'next/dynamic'
import { useApolloClient, useMutation, useQuery } from '@apollo/client/react'
import { toast } from 'sonner'
import type { ApplicationStatus, SavedJob } from '@angkop/shared'
import { useTranslations } from 'next-intl'
import { PageHeader } from '@/components/page-header'
import { ErrorMessage } from '@/components/error-message'
import { PaginationControls } from '@/components/pagination-controls'
import { ActiveFilters } from '@/components/common/active-filters'
import { type DataTableSort } from '@/components/common/data-table'
import { EmptyState } from '@/components/common/empty-state'
import { FilterSelect } from '@/components/common/filter-select'
import { useUrlFilters } from '@/hooks/use-url-filters'
import { invalidateCachedFields } from '@/lib/job-cache'
import { ApplicationStatsRow } from './components/application-stats-row'
import { ApplicationsTable } from './components/applications-table'
import { ApplicationsSkeleton } from './components/applications-skeleton'
import { PAGE_SIZE } from './constants'
import { useStatusOptions } from './hooks/use-status-options'
import type { ApplicationRowPending } from './types'
import { isApplicationStatus, isSavedJobSortField } from './utils'
import {
  ADD_TAG_MUTATION,
  REMOVE_TAG_MUTATION,
  SAVED_JOBS_QUERY,
  SAVED_JOB_STATS_QUERY,
  SET_INTERVIEW_DATE_MUTATION,
  UNSAVE_JOB_MUTATION,
  UPDATE_STATUS_MUTATION
} from './queries'
import { useErrorDescription } from '@/hooks/use-error-description'

// Only needed once the user opens a job's match details, not on every applications load.
const ApplicationInsightDialog = dynamic(
  () => import('./components/application-insight-dialog').then((mod) => mod.ApplicationInsightDialog),
  { ssr: false }
)

type SavedJobsQueryResult = {
  savedJobs: { items: SavedJob[]; total: number }
}

type SavedJobStats = {
  total: number
  inProgress: number
  upcomingInterviews: number
  successful: number
}

type SavedJobStatsQueryResult = {
  savedJobStats: SavedJobStats
}

const DEFAULT_SORT: DataTableSort = { key: 'SAVED_AT', direction: 'DESC' }

const EMPTY_PENDING_STATE: ApplicationRowPending = {
  status: false,
  interviewDate: false,
  removingTag: null,
  unsave: false
}

export function ApplicationsPage() {
  const translate = useTranslations()
  const describeError = useErrorDescription()
  const statusOptions = useStatusOptions()
  const apolloClient = useApolloClient()
  // The status filter and page live in the URL, so they survive a refresh.
  const filters = useUrlFilters()
  const page = filters.page
  const rawStatus = filters.getParam('status')
  const status = rawStatus && isApplicationStatus(rawStatus) ? rawStatus : undefined
  const [sort, setSort] = useState<DataTableSort>(DEFAULT_SORT)
  const [insightTarget, setInsightTarget] = useState<SavedJob | null>(null)
  // Each card has five independently-triggerable mutations, and Apollo's mutation `loading`
  // is shared across every row — keyed per-job state is what lets one job's tag edit stay
  // disabled without freezing every other card's controls too.
  const [pendingByJob, setPendingByJob] = useState<Record<string, ApplicationRowPending>>({})

  function getPending(jobId: string): ApplicationRowPending {
    return pendingByJob[jobId] ?? EMPTY_PENDING_STATE
  }

  function setPendingField<K extends keyof ApplicationRowPending>(
    jobId: string,
    field: K,
    value: ApplicationRowPending[K]
  ) {
    setPendingByJob((prev) => ({
      ...prev,
      [jobId]: { ...(prev[jobId] ?? EMPTY_PENDING_STATE), [field]: value }
    }))
  }

  // cache-and-network, not the default cache-first — saving a job happens from Listings
  // or Matches, not this page, so a cached result here would otherwise keep showing the
  // list from before that save until the user hard-refreshes.
  const { data, loading, error, refetch } = useQuery<SavedJobsQueryResult>(SAVED_JOBS_QUERY, {
    variables: {
      page,
      pageSize: PAGE_SIZE,
      status,
      sortBy: isSavedJobSortField(sort.key) ? sort.key : undefined,
      sortDirection: sort.direction
    },
    fetchPolicy: 'cache-and-network'
  })
  const {
    data: statsData,
    loading: statsLoading,
    refetch: refetchStats
  } = useQuery<SavedJobStatsQueryResult>(SAVED_JOB_STATS_QUERY, {
    fetchPolicy: 'cache-and-network'
  })

  const [updateStatus] = useMutation(UPDATE_STATUS_MUTATION)
  const [setInterviewDate] = useMutation(SET_INTERVIEW_DATE_MUTATION)
  const [addTag] = useMutation(ADD_TAG_MUTATION)
  const [removeTag] = useMutation(REMOVE_TAG_MUTATION)
  const [unsaveJob] = useMutation(UNSAVE_JOB_MUTATION)

  const pageItems = data?.savedJobs.items ?? []
  const total = data?.savedJobs.total ?? 0
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const stats = statsData?.savedJobStats

  function handleSortChange(next: DataTableSort) {
    setSort(next)
    filters.goToPage(1)
  }

  function handleStatusFilterChange(next: string | undefined) {
    filters.setFilter('status', next)
  }

  async function handleStatusChange(jobId: string, newStatus: ApplicationStatus) {
    setPendingField(jobId, 'status', true)
    try {
      await updateStatus({ variables: { jobId, status: newStatus } })
      // The mutation's own response already updates this row's status everywhere it's
      // cached (Apollo normalizes by SavedJob.id) - an unfiltered view just reflects the
      // new value in place. A status filter is the one case a list refetch still earns
      // its keep: the row may no longer belong in the current filtered page at all, and
      // only the server knows what should replace it.
      // allSettled: the status is already saved, so a failed refresh must not read as a failed
      // update. The list and stats keep their current values until the next load.
      await Promise.allSettled([
        status ? refetch() : Promise.resolve(),
        refetchStats()
      ])
      toast.success(
        translate('applications.statusUpdated', {
          status: translate(`options.applicationStatuses.${newStatus}`)
        })
      )
    } catch (error) {
      toast.error(translate('applications.statusUpdateFailed'), {
        description: describeError(error instanceof Error ? error : undefined)
      })
    } finally {
      setPendingField(jobId, 'status', false)
    }
  }

  async function handleInterviewDateChange(jobId: string, interviewDate: string) {
    setPendingField(jobId, 'interviewDate', true)
    try {
      await setInterviewDate({ variables: { jobId, interviewDate: interviewDate || null } })
      // interviewDate never changes which page or status filter a row belongs in - the
      // mutation's own response already updates this row via Apollo's normalized cache.
      // Only the (cheap, non-scoring) stats row needs a fresh read.
      // Sorted by interview date, the row may move to another page, so the list is read again.
      await Promise.allSettled([sort.key === 'INTERVIEW_DATE' ? refetch() : Promise.resolve(), refetchStats()])
      toast.success(
        interviewDate
          ? translate('applications.interviewDateSaved')
          : translate('applications.interviewDateCleared')
      )
    } catch (error) {
      toast.error(translate('applications.interviewDateFailed'), {
        description: describeError(error instanceof Error ? error : undefined)
      })
    } finally {
      setPendingField(jobId, 'interviewDate', false)
    }
  }

  async function handleAddTag(jobId: string, tag: string) {
    try {
      // Tags never affect list membership, page, or the stats row - the mutation's own
      // response already updates this row via Apollo's normalized cache, so no follow-up
      // network call is needed at all.
      await addTag({ variables: { jobId, tag } })
      toast.success(translate('applications.tagAdded', { tag }))
    } catch (error) {
      toast.error(translate('applications.tagAddFailed'), {
        description: describeError(error instanceof Error ? error : undefined)
      })
    }
  }

  async function handleRemoveTag(jobId: string, tag: string) {
    setPendingField(jobId, 'removingTag', tag)
    try {
      await removeTag({ variables: { jobId, tag } })
      toast.success(translate('applications.tagRemoved', { tag }))
    } catch (error) {
      toast.error(translate('applications.tagRemoveFailed'), {
        description: describeError(error instanceof Error ? error : undefined)
      })
    } finally {
      setPendingField(jobId, 'removingTag', null)
    }
  }

  async function handleUnsave(jobId: string) {
    setPendingField(jobId, 'unsave', true)
    try {
      // Unlike the field edits above, this changes list membership and total count - a
      // point cache update can't safely express "and the next row from the following page
      // now belongs here instead" without asking the server, so this one keeps the refetch.
      await unsaveJob({ variables: { jobId } })
      await Promise.allSettled([refetch(), refetchStats()])
      // This page refreshed its own list and stats above. Everything else that reads the saved
      // set - the skill gap report, saved ids on Listings, the matches feed - is now stale.
      invalidateCachedFields(apolloClient, ['jobMatches', 'savedJobIds', 'savedJobCount', 'skillGaps'])
      toast.success(translate('applications.removed'))
    } catch (unsaveError) {
      toast.error(translate('applications.removeFailed'), {
        description: describeError(unsaveError instanceof Error ? unsaveError : undefined)
      })
    } finally {
      setPendingField(jobId, 'unsave', false)
    }
  }

  return (
    <div>
      <PageHeader
        title={translate('applications.title')}
        description={translate('applications.description')}
      />

      {statsLoading && !statsData ? (
        <ApplicationsSkeleton />
      ) : error && !data ? (
        <ErrorMessage onRetry={refetch} retryLabel={translate('applications.reload')}>
          {translate('applications.loadFailed')} {describeError(error)}
        </ErrorMessage>
      ) : !stats || stats.total === 0 ? (
        <p className="text-sm text-muted-foreground">
          {translate('applications.empty')}
        </p>
      ) : (
        <div className="flex flex-col gap-6">
          <ApplicationStatsRow stats={stats} />

          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <FilterSelect
                label={translate('applications.statusFilter')}
                multiple={false}
                options={statusOptions}
                value={status ? [status] : []}
                onValueChange={(next) => handleStatusFilterChange(next[0])}
              />
              <p className="text-xs text-muted-foreground">
                {translate('applications.applicationCount', { count: total })}
              </p>
            </div>
            <ActiveFilters
              filters={
                status
                  ? [
                      {
                        key: 'status',
                        label: translate('applications.activeStatus', {
                          status: translate(`options.applicationStatuses.${status}`)
                        }),
                        onRemove: () => handleStatusFilterChange(undefined)
                      }
                    ]
                  : []
              }
              onClearAll={() => handleStatusFilterChange(undefined)}
            />
          </div>

          <ApplicationsTable
            rows={pageItems}
            isLoading={loading && !data}
            emptyState={
              <EmptyState
                icon={SearchX}
                title={translate('applications.noFilteredTitle')}
                description={translate('applications.noFilteredDescription')}
              />
            }
            sort={sort}
            onSortChange={handleSortChange}
            handlers={{
              onStatusChange: handleStatusChange,
              onInterviewDateChange: handleInterviewDateChange,
              onAddTag: handleAddTag,
              onRemoveTag: handleRemoveTag,
              onUnsave: handleUnsave,
              onViewInsight: setInsightTarget
            }}
            getPending={getPending}
          />

          <PaginationControls page={page} pageCount={pageCount} onChange={filters.goToPage} />
        </div>
      )}

      {insightTarget ? (
        <ApplicationInsightDialog
          open={Boolean(insightTarget)}
          onOpenChange={(open) => {
            if (!open) setInsightTarget(null)
          }}
          savedJob={insightTarget}
        />
      ) : null}
    </div>
  )
}
