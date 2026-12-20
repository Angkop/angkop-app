import type { ApplicationStatus, SavedJob } from '@angkop/shared'

// What every row of the applications list can do, the same in the table and the stacked cards.
export type ApplicationRowHandlers = {
  onStatusChange: (jobId: string, status: ApplicationStatus) => void
  onInterviewDateChange: (jobId: string, interviewDate: string) => void
  onAddTag: (jobId: string, tag: string) => void
  onRemoveTag: (jobId: string, tag: string) => void
  onUnsave: (jobId: string) => Promise<void>
  onViewInsight: (savedJob: SavedJob) => void
}

// Which of a row's edits are still saving, so only that row's controls wait.
export type ApplicationRowPending = {
  status: boolean
  interviewDate: boolean
  removingTag: string | null
  unsave: boolean
}
