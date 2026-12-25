import type { ApplicationDraft, ApplicationStatus, SavedJob } from '@angkop/shared'

// What every application can do, the same on a board card, a list row and in the sheet.
export type ApplicationRowHandlers = {
  onStatusChange: (jobId: string, status: ApplicationStatus) => void
  onInterviewDateChange: (jobId: string, interviewDate: string) => void
  onAddTag: (jobId: string, tag: string) => void
  onRemoveTag: (jobId: string, tag: string) => void
  onUnsave: (jobId: string) => Promise<boolean>
  // Opens the detail sheet for this job id.
  onOpen: (jobId: string) => void
}

// Which of a row's edits are still saving, so only that row's controls wait.
export type ApplicationRowPending = {
  status: boolean
  interviewDate: boolean
  removingTag: string | null
  unsave: boolean
}

export type SavedJobsQueryResult = {
  savedJobs: { items: SavedJob[]; total: number }
}

export type SavedJobQueryResult = {
  savedJob: SavedJob | null
}

export type SavedJobStats = {
  total: number
  inProgress: number
  upcomingInterviews: number
  successful: number
  statusCounts: { status: ApplicationStatus; count: number }[]
}

export type SavedJobStatsQueryResult = {
  savedJobStats: SavedJobStats
}

export type UpNextJob = Pick<SavedJob, 'id' | 'status' | 'interviewDate' | 'updatedAt'> & {
  job: Pick<SavedJob['job'], 'id' | 'title' | 'company'>
}

export type SavedJobsUpNextQueryResult = {
  savedJobsUpNext: { upcomingInterviews: UpNextJob[]; needsAttention: UpNextJob[] }
}

export type ApplicationDraftQueryResult = {
  applicationDraft: ApplicationDraft | null
}

export type GmailSenderQueryResult = {
  me: { id: string; email: string }
}
