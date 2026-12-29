'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Briefcase, Columns3, List, SearchX } from 'lucide-react'
import { useQuery } from '@apollo/client/react'
import { APPLICATION_STATUS_LABELS } from '@angkop/shared'
import { PageHeader } from '@/components/page-header'
import { ErrorMessage } from '@/components/error-message'
import { PaginationControls } from '@/components/pagination-controls'
import { ActiveFilters } from '@/components/common/active-filters'
import { type DataTableSort } from '@/components/common/data-table'
import { EmptyState } from '@/components/common/empty-state'
import { FilterSelect } from '@/components/common/filter-select'
import { SearchInput } from '@/components/common/form/search-input'
import { Button, buttonVariants } from '@/components/ui/button'
import { useUrlFilters } from '@/hooks/use-url-filters'
import { ApplicationFunnel } from './components/application-funnel'
import { ApplicationsSkeleton } from './components/applications-skeleton'
import { ApplicationsTable } from './components/applications-table'
import { ApplicationsBoard } from './components/board/applications-board'
import { ApplicationSheet, type SheetTab } from './components/sheet/application-sheet'
import { UpNextPanel } from './components/up-next-panel'
import { PAGE_SIZE, STATUS_OPTIONS, UP_NEXT_LIMIT, VIEW, type ApplicationsView } from './constants'
import { useApplicationActions } from './hooks/use-application-actions'
import { SAVED_JOBS_QUERY, SAVED_JOBS_UP_NEXT_QUERY, SAVED_JOB_STATS_QUERY } from './queries'
import type { SavedJobsQueryResult, SavedJobsUpNextQueryResult, SavedJobStatsQueryResult } from './types'
import { isApplicationStatus, isSavedJobSortField } from './utils'

const DEFAULT_SORT: DataTableSort = { key: 'SAVED_AT', direction: 'DESC' }

// The list view: today's table, kept for people who prefer rows to a board.
function ApplicationsList({
  search,
  page,
  status,
  onStatusFilterChange,
  onPageChange,
  actions
}: {
  search: string
  page: number
  status: ReturnType<typeof statusFromParam>
  onStatusFilterChange: (next: string | undefined) => void
  onPageChange: (page: number) => void
  actions: ReturnType<typeof useApplicationActions>
}) {
  const [sort, setSort] = useState<DataTableSort>(DEFAULT_SORT)
  const { data, loading, error, refetch } = useQuery<SavedJobsQueryResult>(SAVED_JOBS_QUERY, {
    variables: {
      page,
      pageSize: PAGE_SIZE,
      status,
      search: search || undefined,
      sortBy: isSavedJobSortField(sort.key) ? sort.key : undefined,
      sortDirection: sort.direction
    },
    fetchPolicy: 'cache-and-network'
  })
  const total = data?.savedJobs.total ?? 0
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))

  // Removing the last application on the last page leaves that page empty, so step back.
  useEffect(() => {
    if (data && !loading && page > pageCount) onPageChange(pageCount)
  }, [data, loading, page, pageCount, onPageChange])

  if (error && !data) {
    return (
      <ErrorMessage onRetry={refetch} retryLabel='Reload Applications'>
        Could not load applications: {error.message}
      </ErrorMessage>
    )
  }

  return (
    <div className='flex flex-col gap-3'>
      <div className='flex items-center justify-between gap-3'>
        <FilterSelect
          label='Status'
          multiple={false}
          options={STATUS_OPTIONS}
          value={status ? [status] : []}
          onValueChange={(next) => onStatusFilterChange(next[0])}
        />
        <p className='text-xs text-muted-foreground'>
          {total} application{total === 1 ? '' : 's'}
        </p>
      </div>
      <ActiveFilters
        filters={
          status
            ? [
                {
                  key: 'status',
                  label: `Status: ${APPLICATION_STATUS_LABELS[status]}`,
                  onRemove: () => onStatusFilterChange(undefined)
                }
              ]
            : []
        }
        onClearAll={() => onStatusFilterChange(undefined)}
      />
      <ApplicationsTable
        rows={data?.savedJobs.items ?? []}
        isLoading={loading && !data}
        emptyState={
          <EmptyState
            icon={SearchX}
            title='No applications match'
            description='Try another status or search, or clear the filters to see every application.'
          />
        }
        sort={sort}
        onSortChange={(next) => {
          setSort(next)
          onPageChange(1)
        }}
        handlers={actions.handlers}
        getPending={actions.getPending}
      />
      <PaginationControls page={page} pageCount={pageCount} onChange={onPageChange} />
    </div>
  )
}

function statusFromParam(raw: string | null) {
  return raw && isApplicationStatus(raw) ? raw : undefined
}

export function ApplicationsPage() {
  // The view, search, status filter and page live in the URL, so they survive a refresh.
  const filters = useUrlFilters()
  const view: ApplicationsView = filters.getParam('view') === VIEW.LIST ? VIEW.LIST : VIEW.BOARD
  const status = statusFromParam(filters.getParam('status'))
  const search = filters.appliedSearch.trim()

  const [openJobId, setOpenJobId] = useState<string | null>(null)
  const [sheetTab, setSheetTab] = useState<SheetTab>('details')

  function openSheet(jobId: string) {
    setSheetTab('details')
    setOpenJobId(jobId)
  }

  const actions = useApplicationActions({ onOpen: openSheet })

  const stats = useQuery<SavedJobStatsQueryResult>(SAVED_JOB_STATS_QUERY, { fetchPolicy: 'cache-and-network' })
  const upNext = useQuery<SavedJobsUpNextQueryResult>(SAVED_JOBS_UP_NEXT_QUERY, {
    variables: { limit: UP_NEXT_LIMIT },
    fetchPolicy: 'cache-and-network'
  })
  const statsData = stats.data?.savedJobStats

  function renderBody() {
    if (stats.loading && !statsData) return <ApplicationsSkeleton />
    if (stats.error && !statsData) {
      return (
        <ErrorMessage onRetry={stats.refetch} retryLabel='Reload Applications'>
          Could not load applications: {stats.error.message}
        </ErrorMessage>
      )
    }
    if (!statsData || statsData.total === 0) {
      return (
        <EmptyState
          icon={Briefcase}
          title='No saved jobs yet'
          description='Save a job from your matches and it shows up here, ready to track from saved to offer.'
          action={
            <Link href='/matches' className={buttonVariants()}>
              View Matches
            </Link>
          }
        />
      )
    }

    return (
      <div className='flex flex-col gap-6'>
        <ApplicationFunnel stats={statsData} />

        {upNext.data ? (
          <UpNextPanel
            upcomingInterviews={upNext.data.savedJobsUpNext.upcomingInterviews}
            needsAttention={upNext.data.savedJobsUpNext.needsAttention}
            onOpen={openSheet}
          />
        ) : null}

        <div className='flex flex-wrap items-center justify-between gap-3'>
          <SearchInput
            value={filters.draftSearch}
            onValueChange={filters.setDraftSearch}
            placeholder='Search title or company'
            aria-label='Search applications'
            className='w-full sm:w-72'
          />
          <div className='flex items-center gap-1 rounded-lg bg-muted p-1' role='group' aria-label='Choose a view'>
            <Button
              variant='chip'
              size='chip'
              aria-pressed={view === VIEW.BOARD}
              onClick={() => filters.setFilter('view', undefined)}
            >
              <Columns3 className='size-3.5' aria-hidden='true' />
              Board
            </Button>
            <Button
              variant='chip'
              size='chip'
              aria-pressed={view === VIEW.LIST}
              onClick={() => filters.setFilter('view', VIEW.LIST)}
            >
              <List className='size-3.5' aria-hidden='true' />
              List
            </Button>
          </div>
        </div>

        {view === VIEW.BOARD ? (
          <ApplicationsBoard
            search={search}
            getPending={actions.getPending}
            onOpen={openSheet}
            onStatusChange={actions.handlers.onStatusChange}
          />
        ) : (
          <ApplicationsList
            search={search}
            page={filters.page}
            status={status}
            onStatusFilterChange={(next) => filters.setFilter('status', next)}
            onPageChange={filters.goToPage}
            actions={actions}
          />
        )}
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title='Applications'
        description='Move each saved job from saved to offer. Drag a card by its handle to change its stage.'
      />
      {renderBody()}
      <ApplicationSheet
        jobId={openJobId}
        tab={sheetTab}
        onTabChange={setSheetTab}
        onClose={() => setOpenJobId(null)}
        handlers={actions.handlers}
        getPending={actions.getPending}
      />
    </div>
  )
}
