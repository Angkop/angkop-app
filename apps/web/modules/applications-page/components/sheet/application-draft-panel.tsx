'use client'

import { useEffect, useState } from 'react'
import moment from 'moment-timezone'
import { useApolloClient, useMutation, useQuery } from '@apollo/client/react'
import { useForm, FormProvider } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Copy, Download, Ellipsis, FileText, MailCheck, RefreshCw, Send, ShieldCheck } from 'lucide-react'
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
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { DATE_FORMAT, MANILA_TIMEZONE, TIME_FORMAT } from '@/constants/date'
import { useGmailSendToken } from '../../hooks/use-gmail-send-token'
import { buildDraftText, downloadTextFile, draftFileName } from '../../lib/draft-file'
import { countPlaceholders, draftFormSchema, type DraftFormValues } from '../../lib/draft-schema'
import {
  APPLICATION_DRAFT_QUERY,
  GENERATE_APPLICATION_DRAFT_MUTATION,
  GMAIL_SENDER_QUERY,
  SAVE_APPLICATION_DRAFT_MUTATION,
  SEND_APPLICATION_DRAFT_MUTATION
} from '../../queries'
import type { ApplicationDraftQueryResult, GmailSenderQueryResult } from '../../types'

type GenerateResult = { generateApplicationDraft: ApplicationDraft }
type SaveResult = { saveApplicationDraft: ApplicationDraft }
type SendResult = { sendApplicationDraft: { draft: ApplicationDraft } }

function toFormValues(draft: ApplicationDraft): DraftFormValues {
  return {
    recipient: draft.recipient ?? '',
    subject: draft.subject,
    emailBody: draft.emailBody,
    coverLetter: draft.coverLetter
  }
}

function toInput(values: DraftFormValues) {
  return {
    subject: values.subject,
    emailBody: values.emailBody,
    coverLetter: values.coverLetter,
    recipient: values.recipient || null
  }
}

function errorDescription(error: unknown): string | undefined {
  return error instanceof Error ? error.message : undefined
}

function DraftSkeleton() {
  return (
    <div className='space-y-4' aria-hidden='true'>
      <Skeleton className='h-9 w-full' />
      <Skeleton className='h-9 w-full' />
      <Skeleton className='h-40 w-full' />
      <Skeleton className='h-64 w-full' />
    </div>
  )
}

function SentDraft({
  draft,
  savedJob,
  isRegenerating,
  onStartNew
}: {
  draft: ApplicationDraft
  savedJob: SavedJob
  isRegenerating: boolean
  onStartNew: () => void
}) {
  const sentAt = draft.sentAt ? moment(draft.sentAt).tz(MANILA_TIMEZONE) : null
  return (
    <div className='space-y-4'>
      <div className='flex items-start gap-3 rounded-lg bg-accent p-4'>
        <MailCheck className='mt-0.5 size-5 shrink-0 text-primary' aria-hidden='true' />
        <div className='min-w-0 text-sm text-accent-foreground'>
          <p className='font-semibold'>Application sent</p>
          <p>
            Sent to {draft.recipient}
            {sentAt ? ` on ${sentAt.format(DATE_FORMAT)} at ${sentAt.format(TIME_FORMAT)}` : ''} from your Gmail. You can
            find it in your Sent folder.
          </p>
        </div>
      </div>
      <div className='space-y-3 rounded-lg border border-border p-4'>
        <p className='text-sm font-semibold text-foreground'>{draft.subject}</p>
        <p className='text-sm whitespace-pre-line text-foreground'>{draft.emailBody}</p>
        {draft.coverLetter ? (
          <>
            <hr className='border-border' />
            <p className='text-sm whitespace-pre-line text-foreground'>{draft.coverLetter}</p>
          </>
        ) : null}
      </div>
      <div className='flex flex-wrap gap-2'>
        <Button variant='outline' onClick={onStartNew} isLoading={isRegenerating}>
          <RefreshCw className='size-4' aria-hidden='true' />
          Start New Draft
        </Button>
        <Button
          variant='ghost'
          onClick={() => {
            downloadTextFile(draftFileName(savedJob.job.title, savedJob.job.company), buildDraftText(draft))
            toast.success('Sent application downloaded as a text file')
          }}
        >
          <Download className='size-4' aria-hidden='true' />
          Download Text File
        </Button>
      </div>
    </div>
  )
}

function DraftForm({
  draft,
  savedJob,
  senderEmail,
  onSent
}: {
  draft: ApplicationDraft
  savedJob: SavedJob
  senderEmail: string | undefined
  onSent: () => void
}) {
  const apolloClient = useApolloClient()
  const { isConfigured, preload, requestToken } = useGmailSendToken()
  const [confirmSendOpen, setConfirmSendOpen] = useState(false)
  const [confirmRegenerateOpen, setConfirmRegenerateOpen] = useState(false)
  const [isSending, setIsSending] = useState(false)

  const form = useForm<DraftFormValues>({
    resolver: zodResolver(draftFormSchema),
    defaultValues: toFormValues(draft)
  })
  const { formState, handleSubmit, reset, getValues, setValue, setError, watch } = form

  const [saveDraft, saveState] = useMutation<SaveResult>(SAVE_APPLICATION_DRAFT_MUTATION)
  const [generateDraft, generateState] = useMutation<GenerateResult>(GENERATE_APPLICATION_DRAFT_MUTATION)
  const [sendDraft] = useMutation<SendResult>(SEND_APPLICATION_DRAFT_MUTATION)

  // The Google window may only open right after a click, so its script loads now, not on Send.
  useEffect(() => {
    preload()
  }, [preload])

  const jobId = savedJob.job.id
  const recipient = watch('recipient')
  const suggestion = draft.suggestedRecipient && !recipient ? draft.suggestedRecipient : null

  function writeDraft(next: ApplicationDraft) {
    apolloClient.writeQuery({ query: APPLICATION_DRAFT_QUERY, variables: { jobId }, data: { applicationDraft: next } })
  }

  async function handleSave(values: DraftFormValues) {
    try {
      const result = await saveDraft({ variables: { jobId, input: toInput(values) } })
      const saved = result.data?.saveApplicationDraft
      if (saved) {
        writeDraft(saved)
        reset(toFormValues(saved))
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
        writeDraft(next)
        reset(toFormValues(next))
      }
      setConfirmRegenerateOpen(false)
      toast.success('New draft written. Review it before sending.')
    } catch (error) {
      toast.error('Could not write a new draft', { description: errorDescription(error) })
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(buildDraftText(getValues()))
      toast.success('Email and cover letter copied')
    } catch {
      toast.error('Could not copy the text', { description: 'Select the text in the fields and copy it instead.' })
    }
  }

  // Saves what is in the fields now, edits included, without saving the draft or sending anything.
  function handleDownload() {
    downloadTextFile(draftFileName(savedJob.job.title, savedJob.job.company), buildDraftText(getValues()))
    toast.success('Draft downloaded as a text file')
  }

  // Step one of sending: the form must be valid and have a recipient before the confirmation opens.
  function handleReviewSend(values: DraftFormValues) {
    if (!values.recipient) {
      setError('recipient', { message: 'Add the email address to send this application to' })
      return
    }
    setConfirmSendOpen(true)
  }

  // Step two, only from the confirmation: ask Google for gmail.send, then send exactly what was reviewed.
  async function handleConfirmSend() {
    setIsSending(true)
    try {
      const gmailAccessToken = await requestToken(senderEmail)
      const values = getValues()
      const result = await sendDraft({ variables: { jobId, input: toInput(values), gmailAccessToken } })
      const sent = result.data?.sendApplicationDraft.draft
      if (sent) writeDraft(sent)
      setConfirmSendOpen(false)
      toast.success(`Application sent to ${values.recipient}`)
      onSent()
    } catch (error) {
      toast.error('Could not send the application', { description: errorDescription(error) })
    } finally {
      setIsSending(false)
    }
  }

  const placeholders = countPlaceholders(getValues())
  const sendDescription = [
    `"${getValues('subject')}" and your cover letter will be sent to ${getValues('recipient')} from your Gmail${
      senderEmail ? ` (${senderEmail})` : ''
    }.`,
    placeholders > 0
      ? `Your draft still has ${placeholders} placeholder${placeholders === 1 ? '' : 's'} in [square brackets].`
      : null,
    'The first time, Google will ask you to allow Angkop to send email for you. Angkop only sends this one email.'
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={handleSubmit(handleReviewSend)} className='space-y-5'>
        <div className='flex items-start gap-3 rounded-lg bg-muted p-3 text-sm text-foreground'>
          <ShieldCheck className='mt-0.5 size-4 shrink-0 text-primary' aria-hidden='true' />
          <p>
            Written by AI from your profile. Read every line and fill in anything in [square brackets]. Nothing is sent
            until you approve it.
          </p>
        </div>

        <div className='space-y-1.5'>
          <Field<DraftFormValues>
            fieldType={FIELD_TYPE.TEXT_INPUT}
            inputType='email'
            name='recipient'
            label='To'
            placeholder='hr@company.com'
            help='The hiring contact from the job posting. Applying through the listing instead? Copy or download the text from the ⋯ menu.'
          />
          {suggestion ? (
            <Button
              type='button'
              variant='chip'
              size='chip'
              onClick={() => setValue('recipient', suggestion, { shouldDirty: true, shouldValidate: true })}
            >
              Use {suggestion} from the posting
            </Button>
          ) : null}
        </div>

        <Field<DraftFormValues> fieldType={FIELD_TYPE.TEXT_INPUT} name='subject' label='Subject' />
        <Field<DraftFormValues> fieldType={FIELD_TYPE.MULTILINE_TEXT_INPUT} name='emailBody' label='Email message' rows={8} />
        <Field<DraftFormValues>
          fieldType={FIELD_TYPE.MULTILINE_TEXT_INPUT}
          name='coverLetter'
          label='Cover letter'
          help='Sent below your message in the same email.'
          rows={14}
        />

        {!isConfigured ? (
          <p className='text-xs text-muted-foreground'>
            Sending through Gmail isn&apos;t set up on this site yet. Copy or download the text from the ⋯ menu to send it from your own email.
          </p>
        ) : null}
        {/* Pinned to the bottom of the sheet, so Approve and Send stays in reach while scrolling a long letter. */}
        <div className='sticky -bottom-5 -mx-5 -mb-5 flex items-center gap-2 border-t border-border bg-card px-5 py-3'>
          <Button type='submit' disabled={!isConfigured || isSending}>
            <Send className='size-4' aria-hidden='true' />
            Approve and Send
          </Button>
          <Button
            type='button'
            variant='outline'
            isLoading={saveState.loading}
            disabled={!formState.isDirty}
            onClick={handleSubmit(handleSave)}
          >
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
              <DropdownMenuItem onSelect={handleCopy}>
                <Copy className='size-4' aria-hidden='true' />
                Copy Text
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={handleDownload}>
                <Download className='size-4' aria-hidden='true' />
                Download Text File
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setConfirmRegenerateOpen(true)}>
                <RefreshCw className='size-4' aria-hidden='true' />
                Regenerate Draft
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </form>

      <ConfirmDialog
        open={confirmSendOpen}
        onOpenChange={setConfirmSendOpen}
        title={`Send your application to ${savedJob.job.company}?`}
        description={sendDescription}
        confirmLabel='Send Application'
        confirmVariant='default'
        isConfirming={isSending}
        onConfirm={handleConfirmSend}
      />

      <ConfirmDialog
        open={confirmRegenerateOpen}
        onOpenChange={setConfirmRegenerateOpen}
        title='Replace this draft?'
        description={`A new email and cover letter for "${savedJob.job.title}" will replace the current ones, including any edits you made.`}
        confirmLabel='Replace Draft'
        isConfirming={generateState.loading}
        onConfirm={handleRegenerate}
      />
    </FormProvider>
  )
}

// The "Application" tab of the sheet: write, edit and send an application email for this job.
// Gemini writes the first draft only when asked, and nothing is sent without the user's approval.
export function ApplicationDraftPanel({ savedJob, onSent }: { savedJob: SavedJob; onSent: () => void }) {
  const apolloClient = useApolloClient()
  const jobId = savedJob.job.id
  const draftQuery = useQuery<ApplicationDraftQueryResult>(APPLICATION_DRAFT_QUERY, {
    variables: { jobId },
    fetchPolicy: 'cache-and-network'
  })
  const sender = useQuery<GmailSenderQueryResult>(GMAIL_SENDER_QUERY)
  const [generateDraft, generateState] = useMutation<GenerateResult>(GENERATE_APPLICATION_DRAFT_MUTATION)
  const [confirmStartNewOpen, setConfirmStartNewOpen] = useState(false)

  const draft = draftQuery.data?.applicationDraft

  async function handleGenerate() {
    try {
      const result = await generateDraft({ variables: { jobId } })
      const next = result.data?.generateApplicationDraft
      if (next) {
        apolloClient.writeQuery({ query: APPLICATION_DRAFT_QUERY, variables: { jobId }, data: { applicationDraft: next } })
      }
      setConfirmStartNewOpen(false)
      toast.success('Draft written. Review it before sending.')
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
          Writing an email and cover letter for {savedJob.job.title}. This takes a few seconds.
        </p>
        <DraftSkeleton />
      </div>
    ) : (
      <EmptyState
        icon={FileText}
        title='No application email yet'
        description={`Angkop can draft an application email and cover letter for ${savedJob.job.title} at ${savedJob.job.company} from your profile. You review and edit everything before it is sent.`}
        action={
          <Button onClick={handleGenerate} isLoading={generateState.loading}>
            Draft Application
          </Button>
        }
      />
    )
  }

  if (draft.status === 'SENT') {
    return (
      <>
        <SentDraft draft={draft} savedJob={savedJob} isRegenerating={generateState.loading} onStartNew={() => setConfirmStartNewOpen(true)} />
        <ConfirmDialog
          open={confirmStartNewOpen}
          onOpenChange={setConfirmStartNewOpen}
          title='Start a new draft?'
          description={`A new email and cover letter for "${savedJob.job.title}" will be written. The one you sent stays in your Gmail Sent folder.`}
          confirmLabel='Start New Draft'
          confirmVariant='default'
          isConfirming={generateState.loading}
          onConfirm={handleGenerate}
        />
      </>
    )
  }

  // Keyed by the draft's last save, so a regenerated draft starts a fresh form.
  return (
    <DraftForm
      key={draft.updatedAt}
      draft={draft}
      savedJob={savedJob}
      senderEmail={sender.data?.me.email}
      onSent={onSent}
    />
  )
}
