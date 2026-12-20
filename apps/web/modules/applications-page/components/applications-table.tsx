'use client'

import type { ReactNode } from 'react'
import type { SavedJob } from '@angkop/shared'
import { useFormatter, useTranslations } from 'next-intl'
import { DataTable, type DataTableColumn, type DataTableSort } from '@/components/common/data-table'
import { MatchScoreBadge } from '@/components/match-score-badge'
import { formatShortDate } from '@/lib/format'
import type { ApplicationRowHandlers, ApplicationRowPending } from '../types'
import { ApplicationCard } from './application-card'
import {
  ApplicationActions,
  ApplicationInterviewDateField,
  ApplicationJobLink,
  ApplicationStatusField,
  ApplicationTags
} from './application-fields'

export function ApplicationsTable({
  rows,
  isLoading,
  emptyState,
  sort,
  onSortChange,
  handlers,
  getPending
}: {
  rows: SavedJob[]
  isLoading: boolean
  emptyState: ReactNode
  sort: DataTableSort
  onSortChange: (sort: DataTableSort) => void
  handlers: ApplicationRowHandlers
  getPending: (jobId: string) => ApplicationRowPending
}) {
  const translate = useTranslations('applications.table')
  const formatter = useFormatter()

  const columns: DataTableColumn<SavedJob>[] = [
    {
      key: 'job',
      header: translate('job'),
      className: 'max-w-0 w-full',
      cell: (savedJob) => (
        <div className='flex min-w-0 flex-col gap-2'>
          <ApplicationJobLink savedJob={savedJob} />
          <MatchScoreBadge score={savedJob.hybridScore} />
          <ApplicationTags savedJob={savedJob} handlers={handlers} pending={getPending(savedJob.job.id)} />
        </div>
      )
    },
    {
      key: 'status',
      header: translate('status'),
      className: 'w-48 min-w-48',
      cell: (savedJob) => (
        <ApplicationStatusField
          savedJob={savedJob}
          handlers={handlers}
          pending={getPending(savedJob.job.id)}
          hideLabel
        />
      )
    },
    {
      key: 'INTERVIEW_DATE',
      header: translate('interviewDate'),
      className: 'w-44 min-w-44',
      sortable: true,
      defaultDirection: 'ASC',
      cell: (savedJob) => (
        <ApplicationInterviewDateField
          savedJob={savedJob}
          handlers={handlers}
          pending={getPending(savedJob.job.id)}
          hideLabel
        />
      )
    },
    {
      key: 'SAVED_AT',
      header: translate('saved'),
      className: 'w-32 whitespace-nowrap',
      sortable: true,
      defaultDirection: 'DESC',
      cell: (savedJob) => (
        <time dateTime={savedJob.createdAt} className='text-sm text-muted-foreground'>
          {formatShortDate(formatter, savedJob.createdAt)}
        </time>
      )
    },
    {
      key: 'actions',
      header: translate('actions'),
      className: 'w-24',
      cell: (savedJob) => (
        <ApplicationActions savedJob={savedJob} handlers={handlers} pending={getPending(savedJob.job.id)} />
      )
    }
  ]

  return (
    <DataTable
      caption={translate('caption')}
      columns={columns}
      rows={rows}
      getRowKey={(savedJob) => savedJob.id}
      renderStackedRow={(savedJob) => (
        <ApplicationCard savedJob={savedJob} handlers={handlers} pending={getPending(savedJob.job.id)} />
      )}
      emptyState={emptyState}
      isLoading={isLoading}
      sort={sort}
      onSortChange={onSortChange}
    />
  )
}
