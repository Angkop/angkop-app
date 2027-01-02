'use client'

import { useEffect, useState } from 'react'
import { useApolloClient, useMutation, useQuery } from '@apollo/client/react'
import { useForm, FormProvider } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Copy, Download, Ellipsis, FileText, RefreshCw, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import type { ApplicationDraft, SavedJob } from '@angkop/shared'
import { Field } from '@/components/common/form/field'
import { FIELD_TYPE } from '@/components/common/form/constants/field-type'
import { EmptyState } from '@/components/common/empty-state'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ErrorMessage } from '@/components/error-message'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { useAiUsageToast } from '@/hooks/use-ai-usage-toast'
import { downloadTextFile, draftFileName } from '../../lib/draft-file'
import { draftFormSchema, type DraftFormValues } from '../../lib/draft-schema'
import {
  APPLICATION_DRAFT_QUERY,
  GENERATE_APPLICATION_DRAFT_MUTATION,
  SAVE_APPLICATION_DRAFT_MUTATION
} from '../../queries'
import type { ApplicationDraftQueryResult } from '../../types'

type GenerateResult = { generateApplicationDraft: ApplicationDraft }
type SaveResult = { saveApplicationDraft: ApplicationDraft }

function toFormValues(draft: ApplicationDraft): DraftFormValues {
  return { coverLetter: draft.coverLetter }
}

function errorDescription(error: unknown): string | undefined {
  return error instanceof Error ? error.message : undefined
}

function DraftSkeleton() {
  return (
    <div className='space-y-4' aria-hidden='true'>
      <Skeleton className='h-64 w-full' />
    </div>
  )
}

function DraftForm({
  draft,
  savedJob,
  onDirtyChange
}: {
  draft: ApplicationDraft
  savedJob: SavedJob
  onDirtyChange: (isDirty: boolean) => void
}) {
  const apolloClient = useApolloClient()
  const showAiUsage = useAiUsageToast()
  const [confirmRegenerateOpen, setConfirmRegenerateOpen] = useState(false)

  const form = useForm<DraftFormValues>({
    resolver: zodResolver(draftFormSchema),
    defaultValues: toFormValues(draft),
    // Follows a newer draft from the server, but never over edits that aren't saved yet.
    values: toFormValues(draft),
    resetOptions: { keepDirtyValues: true }
  })
  const { formState, handleSubmit, reset, getValues, setValue } = form
  const { isDirty } = formState

  // The sheet asks before closing over unsaved edits.
  useEffect(() => {
    onDirtyChange(isDirty)
    return () => onDirtyChange(false)
  }, [isDirty, onDirtyChange])

  const [saveDraft, saveState] = useMutation<SaveResult>(SAVE_APPLICATION_DRAFT_MUTATION)
  const [generateDraft, generateState] = useMutation<GenerateResult>(GENERATE_APPLICATION_DRAFT_MUTATION)

  const jobId = savedJob.job.id

  function writeDraft(next: ApplicationDraft) {
    apolloClient.writeQuery({ query: APPLICATION_DRAFT_QUERY, variables: { jobId }, data: { applicationDraft: next } })
  }

  async function handleSave(values: DraftFormValues) {
    try {
      const result = await saveDraft({ variables: { jobId, input: values } })
      const saved = result.data?.saveApplicationDraft
      if (saved) {
        const current = getValues('coverLetter')
        reset(toFormValues(saved))
        // Typed while the save was running: still there, still unsaved.
        if (current !== values.coverLetter) setValue('coverLetter', current, { shouldDirty: true })
        writeDraft(saved)
      }
      toast.success('Draft saved')
    } catch (error) {
      toast.error('Could not save the draft', { description: errorDescription(error) })
    }
  }

  async function handleRegenerate() {
    try {
      const result = await generateDraft({ variables: { jobId } })
      const next = result.data?.generateApplicationDraft
      if (next) {
        reset(toFormValues(next))
        writeDraft(next)
      }
      setConfirmRegenerateOpen(false)
      toast.success('New draft written. Review it before using it.')
      void showAiUsage()
    } catch (error) {
      toast.error('Could not write a new draft', { description: errorDescription(error) })
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(getValues('coverLetter'))
      toast.success('Cover letter copied')
    } catch {
      toast.error('Could not copy the text', { description: 'Select the text in the field and copy it instead.' })
    }
  }

  // Downloads what is in the field now, edits included, without saving the draft.
  function handleDownload() {
    downloadTextFile(draftFileName(savedJob.job.title, savedJob.job.company), `${getValues('coverLetter')}\n`)
    toast.success('Cover letter downloaded as a text file')
  }

  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={handleSubmit(handleSave)} className='flex grow flex-col gap-5'>
        <div className='flex items-start gap-3 rounded-lg bg-muted p-3 text-sm text-foreground'>
          <ShieldCheck className='mt-0.5 size-4 shrink-0 text-primary' aria-hidden='true' />
          <p>
            Written by AI from your profile. Read every line and fill in anything in [square brackets] before you use
            it.
          </p>
        </div>

        {/* The letter takes all the height left in the sheet, and never less than its rows. */}
        <Field<DraftFormValues>
          fieldType={FIELD_TYPE.MULTILINE_TEXT_INPUT}
          name='coverLetter'
          label='Cover letter'
          rows={10}
          className='flex grow flex-col [&_textarea]:grow [&_textarea]:resize-none'
        />

        {/* Pinned to the bottom of the sheet, so the actions stay in reach while scrolling a long letter. */}
        <div className='sticky -bottom-5 -mx-5 -mb-5 flex items-center gap-2 border-t border-border bg-card px-5 py-3'>
          <Button type='button' onClick={handleCopy}>
            <Copy className='size-4' aria-hidden='true' />
            Copy Cover Letter
          </Button>
          <Button type='submit' variant='outline' isLoading={saveState.loading} disabled={!isDirty}>
            Save Draft
          </Button>
          {/* The less frequent actions share one menu, so the row keeps one clear primary action. */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type='button' variant='ghost' size='icon' aria-label='More draft actions' className='ml-auto'>
                <Ellipsis className='size-4' aria-hidden='true' />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end' className='w-52'>
              <DropdownMenuItem onSelect={handleDownload}>
                <Download className='size-4' aria-hidden='true' />
                Download Text File
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setConfirmRegenerateOpen(true)}>
                <RefreshCw className='size-4' aria-hidden='true' />
                Regenerate Draft
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </form>

      <ConfirmDialog
        open={confirmRegenerateOpen}
        onOpenChange={setConfirmRegenerateOpen}
        title='Replace this draft?'
        description={`A new cover letter for "${savedJob.job.title}" will replace the current one, including any edits you made.`}
        confirmLabel='Replace Draft'
        isConfirming={generateState.loading}
        onConfirm={handleRegenerate}
      />
    </FormProvider>
  )
}

// The "Cover Letter" tab of the sheet. Gemini writes the first draft only when asked, and the user
// edits it, then copies or downloads it to apply themselves.
export function ApplicationDraftPanel({
  savedJob,
  onDirtyChange
}: {
  savedJob: SavedJob
  // Tells the sheet whether the letter has edits that aren't saved.
  onDirtyChange: (isDirty: boolean) => void
}) {
  const apolloClient = useApolloClient()
  const showAiUsage = useAiUsageToast()
  const jobId = savedJob.job.id
  const draftQuery = useQuery<ApplicationDraftQueryResult>(APPLICATION_DRAFT_QUERY, {
    variables: { jobId },
    fetchPolicy: 'cache-and-network'
  })
  const [generateDraft, generateState] = useMutation<GenerateResult>(GENERATE_APPLICATION_DRAFT_MUTATION)

  const draft = draftQuery.data?.applicationDraft

  async function handleGenerate() {
    try {
      const result = await generateDraft({ variables: { jobId } })
      const next = result.data?.generateApplicationDraft
      if (next) {
        apolloClient.writeQuery({ query: APPLICATION_DRAFT_QUERY, variables: { jobId }, data: { applicationDraft: next } })
      }
      toast.success('Draft written. Review it before using it.')
      void showAiUsage()
    } catch (error) {
      toast.error('Could not write a draft', { description: errorDescription(error) })
    }
  }

  if (draftQuery.loading && !draftQuery.data) return <DraftSkeleton />

  if (draftQuery.error && !draftQuery.data) {
    return (
      <ErrorMessage onRetry={draftQuery.refetch} retryLabel='Reload Draft'>
        Could not load your draft: {draftQuery.error.message}
      </ErrorMessage>
    )
  }

  if (!draft) {
    return generateState.loading ? (
      <div className='space-y-3'>
        <p className='text-sm text-muted-foreground'>
          Writing a cover letter for {savedJob.job.title}. This takes a few seconds.
        </p>
        <DraftSkeleton />
      </div>
    ) : (
      <EmptyState
        icon={FileText}
        title='No cover letter yet'
        description={`Angkop can draft a cover letter for ${savedJob.job.title} at ${savedJob.job.company} from your profile. You review and edit it before you use it.`}
        action={
          <Button onClick={handleGenerate} isLoading={generateState.loading}>
            Draft Cover Letter
          </Button>
        }
      />
    )
  }

  return <DraftForm key={jobId} draft={draft} savedJob={savedJob} onDirtyChange={onDirtyChange} />
}
