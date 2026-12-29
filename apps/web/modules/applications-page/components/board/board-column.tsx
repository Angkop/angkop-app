'use client'

import { useState } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { useQuery } from '@apollo/client/react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorMessage } from '@/components/error-message'
import { cn } from '@/lib/utils'
import { COLUMN_PAGE_SIZE, MAX_COLUMN_PAGE_SIZE, type BoardColumn as BoardColumnConfig } from '../../constants'
import { SAVED_JOBS_QUERY } from '../../queries'
import type { ApplicationRowPending, SavedJobsQueryResult } from '../../types'
import { BoardCard } from './board-card'

function ColumnSkeleton() {
  return (
    <div className='flex flex-col gap-2' aria-hidden='true'>
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className='space-y-2.5 rounded-lg border border-border bg-card p-3'>
          <div className='flex gap-2.5'>
            <Skeleton className='size-8 rounded-md' />
            <div className='flex-1 space-y-1.5'>
              <Skeleton className='h-4 w-4/5' />
              <Skeleton className='h-3 w-1/2' />
            </div>
          </div>
          <Skeleton className='h-5 w-24 rounded-full' />
          <Skeleton className='h-1 w-full' />
        </div>
      ))}
    </div>
  )
}

// One stage of the board. Each column asks the server for its own page of cards, so a long Saved
// list never holds up the Interviewing column. Show More asks for a bigger first page.
export function BoardColumn({
  column,
  search,
  isDropTarget,
  getPending,
  onOpen
}: {
  column: BoardColumnConfig
  search: string
  // True while a card from another column is being dragged, so the column can invite the drop.
  isDropTarget: boolean
  getPending: (jobId: string) => ApplicationRowPending
  onOpen: (jobId: string) => void
}) {
  const [pageSize, setPageSize] = useState(COLUMN_PAGE_SIZE)
  const { setNodeRef, isOver } = useDroppable({ id: column.id, data: { column } })

  const { data: latest, previousData, loading, error, refetch } = useQuery<SavedJobsQueryResult>(SAVED_JOBS_QUERY, {
    variables: {
      page: 1,
      pageSize,
      statuses: column.statuses,
      search: search || undefined,
      sortBy: column.id === 'interviewing' ? 'INTERVIEW_DATE' : 'SAVED_AT',
      sortDirection: column.id === 'interviewing' ? 'ASC' : 'DESC'
    },
    // Saving a job happens on Listings or Matches, so a cached column could be out of date.
    fetchPolicy: 'cache-and-network'
  })

  // Show More and a new search keep the current cards on screen until the next ones arrive.
  const data = latest ?? previousData
  const items = data?.savedJobs.items ?? []
  const total = data?.savedJobs.total ?? 0
  const canShowMore = items.length < total && pageSize < MAX_COLUMN_PAGE_SIZE
  const showStatus = column.statuses.length > 1
  const headingId = `board-column-${column.id}`

  return (
    <section
      ref={setNodeRef}
      aria-labelledby={headingId}
      className={cn(
        'flex min-h-64 flex-col gap-2 rounded-xl border border-border bg-muted/40 p-2.5 transition-colors',
        isDropTarget && 'border-dashed border-primary/40',
        isOver && 'border-primary bg-accent'
      )}
    >
      <div className='flex items-center gap-2 px-1 py-0.5'>
        <span className={cn('size-2 rounded-full', column.dotClassName)} aria-hidden='true' />
        <h2 id={headingId} className='text-sm font-semibold text-foreground'>
          {column.label}
        </h2>
        <span className='rounded-full border border-border bg-card px-2 text-xs text-muted-foreground tabular-nums'>
          {data ? total : '…'}
        </span>
        <span className='ml-auto truncate text-2xs text-muted-foreground'>{column.hint}</span>
      </div>

      {loading && !data ? <ColumnSkeleton /> : null}

      {error && !data ? (
        <ErrorMessage onRetry={refetch} retryLabel='Reload Column'>
          Could not load {column.label.toLowerCase()}: {error.message}
        </ErrorMessage>
      ) : null}

      {data && items.length === 0 ? (
        <p className='rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground'>
          {search
            ? `No ${column.label.toLowerCase()} applications match "${search}".`
            : `Nothing here yet. Drag a card here to move it to ${column.label}.`}
        </p>
      ) : null}

      {items.map((savedJob) => (
        <BoardCard
          key={savedJob.id}
          savedJob={savedJob}
          showStatus={showStatus}
          isSaving={getPending(savedJob.job.id).status}
          onOpen={onOpen}
        />
      ))}

      {canShowMore ? (
        <Button
          variant='ghost'
          size='sm'
          isLoading={loading}
          onClick={() => setPageSize((size) => Math.min(size + COLUMN_PAGE_SIZE, MAX_COLUMN_PAGE_SIZE))}
        >
          Show {Math.min(COLUMN_PAGE_SIZE, total - items.length)} More
        </Button>
      ) : null}
    </section>
  )
}
