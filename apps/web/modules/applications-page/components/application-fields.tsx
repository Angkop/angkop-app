'use client'

import { useState } from 'react'
import { Eye, Trash2 } from 'lucide-react'
import Link from 'next/link'
import type { SavedJob } from '@angkop/shared'
import { useTranslations } from 'next-intl'
import { ChipList } from '@/components/chip-list'
import { DateInput } from '@/components/common/form/date-input'
import { SelectInput } from '@/components/common/form/select-input'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { FormField } from '@/components/form-field'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useStatusOptions } from '../hooks/use-status-options'
import type { ApplicationRowHandlers, ApplicationRowPending } from '../types'
import { isApplicationStatus } from '../utils'

// The pieces of one application row. The desktop table puts each in its own column with the
// label kept for screen readers; the stacked card on phones shows the labels.

export function ApplicationJobLink({ savedJob }: { savedJob: SavedJob }) {
  return (
    <Link href={`/listings/${savedJob.job.id}`} className='block min-w-0 hover:underline'>
      <span className='block truncate text-sm font-medium text-foreground'>{savedJob.job.title}</span>
      <span className='block truncate text-xs text-muted-foreground'>{savedJob.job.company}</span>
    </Link>
  )
}

export function ApplicationStatusField({
  savedJob,
  handlers,
  pending,
  hideLabel = false
}: {
  savedJob: SavedJob
  handlers: ApplicationRowHandlers
  pending: ApplicationRowPending
  hideLabel?: boolean
}) {
  const translate = useTranslations('applications.table')
  const statusOptions = useStatusOptions()

  return (
    <FormField id={`status-${savedJob.id}${hideLabel ? '-table' : ''}`} label={translate('status')} size='sm' hideLabel={hideLabel}>
      {(controlProps) => (
        <SelectInput
          {...controlProps}
          className='h-9 w-full px-3 py-2'
          value={savedJob.status}
          options={statusOptions}
          disabled={pending.status}
          onValueChange={(value) => {
            if (isApplicationStatus(value)) handlers.onStatusChange(savedJob.job.id, value)
          }}
        />
      )}
    </FormField>
  )
}

export function ApplicationInterviewDateField({
  savedJob,
  handlers,
  pending,
  hideLabel = false
}: {
  savedJob: SavedJob
  handlers: ApplicationRowHandlers
  pending: ApplicationRowPending
  hideLabel?: boolean
}) {
  const translate = useTranslations('applications.table')

  return (
    <FormField
      id={`interview-date-${savedJob.id}${hideLabel ? '-table' : ''}`}
      label={translate('interviewDate')}
      size='sm'
      hideLabel={hideLabel}
    >
      {(controlProps) => (
        <DateInput
          {...controlProps}
          value={savedJob.interviewDate ? savedJob.interviewDate.slice(0, 10) : ''}
          disabled={pending.interviewDate}
          onChange={(event) => handlers.onInterviewDateChange(savedJob.job.id, event.target.value)}
          className='h-9 px-3 py-2'
        />
      )}
    </FormField>
  )
}

export function ApplicationTags({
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
    <ChipList
      items={savedJob.tags}
      onAdd={(tag) => handlers.onAddTag(savedJob.job.id, tag)}
      onRemove={(tag) => handlers.onRemoveTag(savedJob.job.id, tag)}
      placeholder={translate('tagPlaceholder')}
      removingItem={pending.removingTag}
    />
  )
}

// View details and remove. Removing asks first and names the job it will remove.
export function ApplicationActions({
  savedJob,
  handlers,
  pending
}: {
  savedJob: SavedJob
  handlers: ApplicationRowHandlers
  pending: ApplicationRowPending
}) {
  const translate = useTranslations('applications.table')
  const [confirmUnsaveOpen, setConfirmUnsaveOpen] = useState(false)

  return (
    <div className='flex shrink-0 items-center gap-1'>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant='ghost'
            size='icon-sm'
            aria-label={translate('viewDetailsFor', { title: savedJob.job.title })}
            onClick={() => handlers.onViewInsight(savedJob)}
          >
            <Eye className='size-4' />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{translate('viewDetails')}</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant='ghost'
            size='icon-sm'
            aria-label={translate('removeFor', { title: savedJob.job.title })}
            disabled={pending.unsave}
            onClick={() => setConfirmUnsaveOpen(true)}
          >
            <Trash2 className='size-4' />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{translate('remove')}</TooltipContent>
      </Tooltip>

      <ConfirmDialog
        open={confirmUnsaveOpen}
        onOpenChange={setConfirmUnsaveOpen}
        title={translate('removeTitle')}
        description={translate('removeDescription', {
          title: savedJob.job.title,
          company: savedJob.job.company
        })}
        confirmLabel={translate('removeConfirm')}
        confirmingLabel={translate('removing')}
        isConfirming={pending.unsave}
        onConfirm={async () => {
          await handlers.onUnsave(savedJob.job.id)
          setConfirmUnsaveOpen(false)
        }}
      />
    </div>
  )
}
