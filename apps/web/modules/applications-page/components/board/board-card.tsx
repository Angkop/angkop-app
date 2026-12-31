'use client'

import moment from 'moment-timezone'
import { CalendarDays, Clock, GripVertical } from 'lucide-react'
import { useDraggable } from '@dnd-kit/core'
import { APPLICATION_STATUS_LABELS, type SavedJob } from '@angkop/shared'
import { Badge } from '@/components/ui/badge'
import { variantForScore } from '@/components/match-score-badge'
import { formatRelativeDate } from '@/lib/relative-date'
import { cn } from '@/lib/utils'
import { STAGE_INDEX, STAGE_LABELS, STALE_DAYS } from '../../constants'

const MAX_TAGS_SHOWN = 3

function companyInitials(company: string): string {
  return company
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('')
}

function staleNote(savedJob: SavedJob): string | null {
  if (savedJob.status !== 'PENDING' && savedJob.status !== 'APPLIED') return null
  const days = moment().diff(moment(savedJob.updatedAt), 'days')
  if (days < STALE_DAYS) return null
  return savedJob.status === 'PENDING' ? `Saved ${days} days ago, not applied` : `No update in ${days} days`
}

// What a card shows, without the drag wiring: the board's drag overlay draws this too.
export function BoardCardContent({
  savedJob,
  showStatus,
  className
}: {
  savedJob: SavedJob
  // Only in a column that holds more than one status, where the detail tells cards apart.
  showStatus: boolean
  className?: string
}) {
  const stage = STAGE_INDEX[savedJob.status]
  const notSelected = savedJob.status === 'UNSUCCESSFUL'
  const stale = staleNote(savedJob)
  const extraTags = savedJob.tags.length - MAX_TAGS_SHOWN
  const percent = Math.round(savedJob.hybridScore * 100)

  return (
    <div className={cn('flex min-w-0 flex-1 flex-col gap-2.5', className)}>
      <div className='flex items-start gap-2.5'>
        <span
          aria-hidden='true'
          className='flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-xs font-semibold text-primary'
        >
          {companyInitials(savedJob.job.company)}
        </span>
        <div className='min-w-0'>
          <p className='line-clamp-2 text-sm leading-snug font-semibold text-foreground'>{savedJob.job.title}</p>
          <p className='truncate text-xs text-muted-foreground'>{savedJob.job.company}</p>
        </div>
      </div>

      <div className='flex flex-wrap items-center gap-1.5'>
        <Badge variant={variantForScore(savedJob.hybridScore)} className='font-display tabular-nums'>
          {percent}% match
        </Badge>
        {showStatus ? <Badge variant='outline'>{APPLICATION_STATUS_LABELS[savedJob.status]}</Badge> : null}
      </div>

      {savedJob.interviewDate ? (
        <p className='flex items-center gap-1.5 text-xs font-medium text-foreground'>
          <CalendarDays className='size-3.5 text-primary' aria-hidden='true' />
          Interview {moment.utc(savedJob.interviewDate).format('ddd, MMM D')}
        </p>
      ) : null}

      {stale ? (
        <p className='flex items-center gap-1.5 text-xs text-foreground'>
          <Clock className='size-3.5 text-match-partial' aria-hidden='true' />
          {stale}
        </p>
      ) : null}

      {savedJob.tags.length > 0 ? (
        <div className='flex flex-wrap gap-1'>
          {savedJob.tags.slice(0, MAX_TAGS_SHOWN).map((tag) => (
            <Badge key={tag} variant='default' className='text-2xs'>
              {tag}
            </Badge>
          ))}
          {extraTags > 0 ? <span className='text-2xs text-muted-foreground'>+{extraTags}</span> : null}
        </div>
      ) : null}

      <div className='flex items-center gap-2 border-t border-border pt-2'>
        <div
          className='flex flex-1 gap-0.5'
          role='img'
          aria-label={`Stage ${stage + 1} of 4: ${STAGE_LABELS[stage]}`}
        >
          {STAGE_LABELS.map((label, index) => (
            <span
              key={label}
              className={cn(
                'h-1 flex-1 rounded-full',
                index > stage ? 'bg-muted' : notSelected && index === 3 ? 'bg-muted-foreground' : 'bg-primary'
              )}
            />
          ))}
        </div>
        <span className='shrink-0 text-2xs text-muted-foreground'>
          Saved {formatRelativeDate(savedJob.createdAt)}
        </span>
      </div>
    </div>
  )
}

// One application on the board. Dragging anywhere on the card moves it between columns (on touch,
// hold first); a plain click or tap opens the sheet. The grip is the keyboard handle: focus it,
// press Space, use the arrow keys, Space again to drop.
export function BoardCard({
  savedJob,
  showStatus,
  isSaving,
  onOpen
}: {
  savedJob: SavedJob
  showStatus: boolean
  isSaving: boolean
  onOpen: (jobId: string) => void
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({
    id: savedJob.job.id,
    data: { savedJob },
    disabled: isSaving
  })

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      className={cn(
        'group flex cursor-grab touch-manipulation gap-1 rounded-lg border border-border bg-card p-3 transition-colors select-none [-webkit-touch-callout:none] hover:border-primary/40 active:cursor-grabbing',
        (isDragging || isSaving) && 'opacity-50'
      )}
    >
      <button
        type='button'
        onClick={() => onOpen(savedJob.job.id)}
        aria-label={`Open ${savedJob.job.title} at ${savedJob.job.company}`}
        className='flex min-w-0 flex-1 cursor-pointer rounded-md text-left outline-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-ring'
      >
        <BoardCardContent savedJob={savedJob} showStatus={showStatus} />
      </button>
      <button
        ref={setActivatorNodeRef}
        type='button'
        {...attributes}
        aria-label={`Move ${savedJob.job.title} to another stage`}
        className='touch-target relative -mr-1 flex w-6 shrink-0 cursor-grab items-start justify-center rounded-md pt-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing'
      >
        <GripVertical className='size-4' />
      </button>
    </div>
  )
}
