'use client'

import { useCallback, useState } from 'react'
import { useApolloClient, useMutation } from '@apollo/client/react'
import { toast } from 'sonner'
import { APPLICATION_STATUS_LABELS, type ApplicationStatus } from '@angkop/shared'
import { APPLICATION_STATUS_DERIVED_FIELDS, SAVED_JOB_DERIVED_FIELDS } from '@/constants/job-cache'
import { invalidateCachedFields } from '@/lib/job-cache'
import { BOARD_REFETCH_QUERIES } from '../constants'
import {
  ADD_TAG_MUTATION,
  REMOVE_TAG_MUTATION,
  SET_INTERVIEW_DATE_MUTATION,
  UNSAVE_JOB_MUTATION,
  UPDATE_STATUS_MUTATION
} from '../queries'
import type { ApplicationRowHandlers, ApplicationRowPending } from '../types'

const EMPTY_PENDING_STATE: ApplicationRowPending = {
  status: false,
  interviewDate: false,
  removingTag: null,
  unsave: false
}

// Refetched by refreshBoard, so they are already current.
const BOARD_FIELDS = new Set(['savedJobs', 'savedJobStats', 'savedJobsUpNext'])

function errorDescription(error: unknown): string | undefined {
  return error instanceof Error ? error.message : undefined
}

// The edits every application supports, shared by the board, the list and the sheet. Apollo's
// mutation `loading` is shared across rows, so pending state is kept per job: one card's edit
// waits without freezing every other card.
export function useApplicationActions({ onOpen }: { onOpen: (jobId: string) => void }) {
  const apolloClient = useApolloClient()
  const [pendingByJob, setPendingByJob] = useState<Record<string, ApplicationRowPending>>({})

  const [updateStatus] = useMutation(UPDATE_STATUS_MUTATION)
  const [setInterviewDate] = useMutation(SET_INTERVIEW_DATE_MUTATION)
  const [addTag] = useMutation(ADD_TAG_MUTATION)
  const [removeTag] = useMutation(REMOVE_TAG_MUTATION)
  const [unsaveJob] = useMutation(UNSAVE_JOB_MUTATION)

  const getPending = useCallback(
    (jobId: string): ApplicationRowPending => pendingByJob[jobId] ?? EMPTY_PENDING_STATE,
    [pendingByJob]
  )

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

  // Every board column, the list, the funnel and Up next. allSettled: the edit is already saved,
  // so a failed refresh must not read as a failed edit.
  const refreshBoard = useCallback(async () => {
    await Promise.allSettled([apolloClient.refetchQueries({ include: BOARD_REFETCH_QUERIES })])
  }, [apolloClient])

  async function handleStatusChange(jobId: string, status: ApplicationStatus) {
    setPendingField(jobId, 'status', true)
    try {
      await updateStatus({ variables: { jobId, status } })
      invalidateCachedFields(apolloClient, APPLICATION_STATUS_DERIVED_FIELDS)
      // A new status can move the card to another column, so every column reads again.
      await refreshBoard()
      toast.success(`Status updated to ${APPLICATION_STATUS_LABELS[status]}`)
    } catch (error) {
      toast.error('Could not update status', { description: errorDescription(error) })
    } finally {
      setPendingField(jobId, 'status', false)
    }
  }

  async function handleInterviewDateChange(jobId: string, interviewDate: string) {
    setPendingField(jobId, 'interviewDate', true)
    try {
      await setInterviewDate({ variables: { jobId, interviewDate: interviewDate || null } })
      // Up next and the list's interview-date sort depend on it.
      await refreshBoard()
      toast.success(interviewDate ? 'Interview date saved' : 'Interview date cleared')
    } catch (error) {
      toast.error('Could not update interview date', { description: errorDescription(error) })
    } finally {
      setPendingField(jobId, 'interviewDate', false)
    }
  }

  async function handleAddTag(jobId: string, tag: string) {
    try {
      // Tags change no column, count or page: the mutation's own response updates the row.
      await addTag({ variables: { jobId, tag } })
      toast.success(`Tag "${tag}" added`)
    } catch (error) {
      toast.error('Could not add tag', { description: errorDescription(error) })
    }
  }

  async function handleRemoveTag(jobId: string, tag: string) {
    setPendingField(jobId, 'removingTag', tag)
    try {
      await removeTag({ variables: { jobId, tag } })
      toast.success(`Tag "${tag}" removed`)
    } catch (error) {
      toast.error('Could not remove tag', { description: errorDescription(error) })
    } finally {
      setPendingField(jobId, 'removingTag', null)
    }
  }

  // True once removed, so a caller (the sheet) can close itself.
  async function handleUnsave(jobId: string): Promise<boolean> {
    setPendingField(jobId, 'unsave', true)
    try {
      await unsaveJob({ variables: { jobId } })
      await refreshBoard()
      // Everything else that reads the saved set is stale too.
      invalidateCachedFields(apolloClient, SAVED_JOB_DERIVED_FIELDS.filter((field) => !BOARD_FIELDS.has(field)))
      toast.success('Removed from your applications')
      return true
    } catch (error) {
      toast.error('Could not remove this job', { description: errorDescription(error) })
      return false
    } finally {
      setPendingField(jobId, 'unsave', false)
    }
  }

  const handlers: ApplicationRowHandlers = {
    onStatusChange: handleStatusChange,
    onInterviewDateChange: handleInterviewDateChange,
    onAddTag: handleAddTag,
    onRemoveTag: handleRemoveTag,
    onUnsave: handleUnsave,
    onOpen
  }

  return { handlers, getPending }
}
