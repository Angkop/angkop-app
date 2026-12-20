import type { SavedJob } from '@angkop/shared'
import { useTranslations } from 'next-intl'
import { MatchScoreBadge } from '@/components/match-score-badge'
import type { ApplicationRowHandlers, ApplicationRowPending } from '../types'
import {
  ApplicationActions,
  ApplicationInterviewDateField,
  ApplicationJobLink,
  ApplicationStatusField,
  ApplicationTags
} from './application-fields'

// One application as a stacked row, for phone widths where the table would not fit.
export function ApplicationCard({
  savedJob,
  handlers,
  pending
}: {
  savedJob: SavedJob
  handlers: ApplicationRowHandlers
  pending: ApplicationRowPending
}) {
  const translate = useTranslations('applications.table')

  return (
    <div className='flex flex-col gap-3 rounded-lg border border-border p-4'>
      <div className='flex items-start justify-between gap-3'>
        <ApplicationJobLink savedJob={savedJob} />
        <ApplicationActions savedJob={savedJob} handlers={handlers} pending={pending} />
      </div>

      <MatchScoreBadge score={savedJob.hybridScore} />

      <div className='grid gap-4 sm:grid-cols-2'>
        <ApplicationStatusField savedJob={savedJob} handlers={handlers} pending={pending} />
        <ApplicationInterviewDateField savedJob={savedJob} handlers={handlers} pending={pending} />
      </div>

      <div className='space-y-1.5'>
        <p className='text-xs text-muted-foreground'>{translate('tags')}</p>
        <ApplicationTags savedJob={savedJob} handlers={handlers} pending={pending} />
      </div>
    </div>
  )
}
