'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@apollo/client/react'
import { ExternalLink, Trash2 } from 'lucide-react'
import { APPLICATION_STATUS_LABELS, type SavedJob } from '@angkop/shared'
import { Heading } from '@/components/common/typography'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ErrorMessage } from '@/components/error-message'
import { Button, buttonVariants } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'
import { STAGE_INDEX, STAGE_LABELS } from '../../constants'
import { SAVED_JOB_QUERY } from '../../queries'
import type { ApplicationRowHandlers, ApplicationRowPending, SavedJobQueryResult } from '../../types'
import { ApplicationInterviewDateField, ApplicationStatusField, ApplicationTags } from '../application-fields'
import { ApplicationDraftPanel } from './application-draft-panel'
import { ApplicationMatch } from './application-match'

export type SheetTab = 'details' | 'cover-letter'

function StageStepper({ savedJob }: { savedJob: SavedJob }) {
  const stage = STAGE_INDEX[savedJob.status]
  const notSelected = savedJob.status === 'UNSUCCESSFUL'
  return (
    <ol className='grid grid-cols-4 gap-1.5' aria-label='Application stage'>
      {STAGE_LABELS.map((label, index) => {
        const reached = index <= stage
        const current = index === stage
        return (
          <li key={label} className='space-y-1.5' aria-current={current ? 'step' : undefined}>
            <span
              className={cn(
                'block h-1.5 rounded-full',
                !reached ? 'bg-muted' : notSelected && index === 3 ? 'bg-muted-foreground' : 'bg-primary'
              )}
            />
            <span className={cn('block text-xs', current ? 'font-semibold text-foreground' : 'text-muted-foreground')}>
              {index === 3 && stage === 3 ? APPLICATION_STATUS_LABELS[savedJob.status] : label}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function SheetSkeleton() {
  return (
    <div className='space-y-5 p-5' aria-hidden='true'>
      <Skeleton className='h-6 w-3/4' />
      <Skeleton className='h-4 w-1/2' />
      <Skeleton className='h-10 w-full' />
      <Skeleton className='h-32 w-full' />
      <Skeleton className='h-48 w-full' />
    </div>
  )
}

// One application in full, opened from a card, a list row or Up next. Details edits the status,
// interview date and tags; Cover Letter drafts one with AI to edit and copy.
export function ApplicationSheet({
  jobId,
  tab,
  onTabChange,
  onClose,
  handlers,
  getPending
}: {
  jobId: string | null
  tab: SheetTab
  onTabChange: (tab: SheetTab) => void
  onClose: () => void
  handlers: ApplicationRowHandlers
  getPending: (jobId: string) => ApplicationRowPending
}) {
  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false)
  const [hasUnsavedDraft, setHasUnsavedDraft] = useState(false)
  // Where the user was going when unsaved cover letter edits stopped them.
  const [blockedMove, setBlockedMove] = useState<'close' | 'details' | null>(null)
  const { data, loading, error, refetch } = useQuery<SavedJobQueryResult>(SAVED_JOB_QUERY, {
    variables: { jobId },
    skip: !jobId,
    fetchPolicy: 'cache-and-network'
  })
  const savedJob = data?.savedJob ?? null
  const pending = jobId ? getPending(jobId) : null

  function requestClose() {
    if (hasUnsavedDraft) setBlockedMove('close')
    else onClose()
  }

  function requestTab(next: SheetTab) {
    if (next === 'details' && hasUnsavedDraft) setBlockedMove('details')
    else onTabChange(next)
  }

  function discardDraftEdits() {
    setHasUnsavedDraft(false)
    setBlockedMove(null)
    if (blockedMove === 'close') onClose()
    else onTabChange('details')
  }

  return (
    <Sheet open={Boolean(jobId)} onOpenChange={(open) => !open && requestClose()}>
      <SheetContent className='sm:max-w-xl'>
        {loading && !data ? (
          <>
            <SheetTitle className='sr-only'>Loading application</SheetTitle>
            <SheetSkeleton />
          </>
        ) : null}

        {error && !data ? (
          <div className='p-5'>
            <SheetTitle className='sr-only'>Application</SheetTitle>
            <ErrorMessage onRetry={refetch} retryLabel='Reload Application'>
              Could not load this application: {error.message}
            </ErrorMessage>
          </div>
        ) : null}

        {data && !savedJob ? (
          <div className='p-5'>
            <SheetTitle>This application was removed</SheetTitle>
            <SheetDescription>It is no longer in your saved jobs. Save it again from Listings to track it.</SheetDescription>
          </div>
        ) : null}

        {savedJob && pending ? (
          <>
            <SheetHeader className='items-start pr-12'>
              <span
                aria-hidden='true'
                className='flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-sm font-semibold text-primary'
              >
                {savedJob.job.company.slice(0, 2).toUpperCase()}
              </span>
              <div className='min-w-0 flex-1 space-y-0.5'>
                <SheetTitle className='line-clamp-2'>{savedJob.job.title}</SheetTitle>
                <SheetDescription className='truncate'>
                  {savedJob.job.company}
                  {savedJob.job.sourceName ? ` · via ${savedJob.job.sourceName}` : ''}
                </SheetDescription>
              </div>
              {/* Actions on the job itself live here, so the sheet has one action bar: the draft's. */}
              <div className='flex shrink-0 items-center gap-0.5'>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Link
                      href={`/listings/${savedJob.job.id}`}
                      aria-label={`Open the listing for ${savedJob.job.title}`}
                      className={buttonVariants({ variant: 'ghost', size: 'icon-sm' })}
                    >
                      <ExternalLink className='size-4' aria-hidden='true' />
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent>Open Listing</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant='ghost'
                      size='icon-sm'
                      aria-label={`Remove the application for ${savedJob.job.title}`}
                      className='text-destructive hover:text-destructive'
                      disabled={pending.unsave}
                      onClick={() => setConfirmRemoveOpen(true)}
                    >
                      <Trash2 className='size-4' aria-hidden='true' />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Remove Application</TooltipContent>
                </Tooltip>
              </div>
            </SheetHeader>

            <Tabs
              value={tab}
              onValueChange={(next) => requestTab(next === 'cover-letter' ? 'cover-letter' : 'details')}
              className='flex min-h-0 flex-1 flex-col'
            >
              <div className='border-b border-border px-5 py-2'>
                <TabsList>
                  <TabsTrigger value='details'>Details</TabsTrigger>
                  <TabsTrigger value='cover-letter'>Cover Letter</TabsTrigger>
                </TabsList>
              </div>

              <SheetBody className='flex flex-col pt-4'>
                <TabsContent value='details' className='mt-0 space-y-6'>
                  <section aria-labelledby='sheet-stage-heading' className='space-y-3'>
                    <Heading as='h3' variant='section' id='sheet-stage-heading'>
                      Stage
                    </Heading>
                    <StageStepper savedJob={savedJob} />
                    <div className='grid gap-4 sm:grid-cols-2'>
                      <ApplicationStatusField savedJob={savedJob} handlers={handlers} pending={pending} />
                      <ApplicationInterviewDateField savedJob={savedJob} handlers={handlers} pending={pending} />
                    </div>
                  </section>

                  <section aria-labelledby='sheet-tags-heading' className='space-y-2'>
                    <Heading as='h3' variant='section' id='sheet-tags-heading'>
                      Tags
                    </Heading>
                    <ApplicationTags savedJob={savedJob} handlers={handlers} pending={pending} />
                  </section>

                  <ApplicationMatch jobId={savedJob.job.id} />
                </TabsContent>

                <TabsContent value='cover-letter' className='mt-0 grow flex-col data-[state=active]:flex'>
                  <ApplicationDraftPanel savedJob={savedJob} onDirtyChange={setHasUnsavedDraft} />
                </TabsContent>
              </SheetBody>
            </Tabs>

            <ConfirmDialog
              open={blockedMove !== null}
              onOpenChange={(open) => !open && setBlockedMove(null)}
              title='Discard your edits?'
              description={`Your changes to the cover letter for "${savedJob.job.title}" are not saved.`}
              confirmLabel='Discard Edits'
              cancelLabel='Keep Editing'
              onConfirm={discardDraftEdits}
            />

            <ConfirmDialog
              open={confirmRemoveOpen}
              onOpenChange={setConfirmRemoveOpen}
              title='Remove this application?'
              description={`"${savedJob.job.title}" at ${savedJob.job.company} will be removed from your tracked applications, including its status, tags, interview date and cover letter.`}
              confirmLabel='Remove Application'
              isConfirming={pending.unsave}
              onConfirm={async () => {
                if (await handlers.onUnsave(savedJob.job.id)) {
                  setConfirmRemoveOpen(false)
                  onClose()
                }
              }}
            />
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
