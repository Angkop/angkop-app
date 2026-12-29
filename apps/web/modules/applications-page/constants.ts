import { APPLICATION_STATUS_LABELS, APPLICATION_STATUS_ORDER, type ApplicationStatus } from '@angkop/shared'

export const STATUS_ORDER: ApplicationStatus[] = APPLICATION_STATUS_ORDER

// Rows per page in the list view.
export const PAGE_SIZE = 10

export const STATUS_OPTIONS = STATUS_ORDER.map((status) => ({
  value: status,
  label: APPLICATION_STATUS_LABELS[status]
}))

export const VIEW = {
  BOARD: 'board',
  LIST: 'list'
} as const

export type ApplicationsView = (typeof VIEW)[keyof typeof VIEW]

export type BoardColumnId = 'saved' | 'applied' | 'interviewing' | 'outcome'

export type BoardColumn = {
  id: BoardColumnId
  label: string
  hint: string
  // Every status that lands a card in this column.
  statuses: ApplicationStatus[]
  // What a card dropped here becomes, or null to ask the user. A card already in one of `statuses`
  // keeps its status.
  dropStatus: ApplicationStatus | null
  // Tailwind background for the column's dot: a token, never a hex value.
  dotClassName: string
}

// The board groups the seven statuses into four stages. The detailed status is still on every
// card and in the sheet.
export const BOARD_COLUMNS: BoardColumn[] = [
  {
    id: 'saved',
    label: 'Saved',
    hint: 'Not applied yet',
    statuses: ['PENDING'],
    dropStatus: 'PENDING',
    dotClassName: 'bg-muted-foreground'
  },
  {
    id: 'applied',
    label: 'Applied',
    hint: 'Waiting to hear back',
    statuses: ['APPLIED'],
    dropStatus: 'APPLIED',
    dotClassName: 'bg-primary/50'
  },
  {
    id: 'interviewing',
    label: 'Interviewing',
    hint: 'Prepare for these',
    statuses: ['AWAITING_INTERVIEW', 'ONGOING_INTERVIEW', 'INTERVIEWED'],
    dropStatus: 'AWAITING_INTERVIEW',
    dotClassName: 'bg-match-partial'
  },
  {
    id: 'outcome',
    label: 'Outcome',
    hint: 'Closed',
    statuses: ['SUCCESSFUL', 'UNSUCCESSFUL'],
    dropStatus: null,
    dotClassName: 'bg-match-strong'
  }
]

// Cards a column loads at first, and how many more each Show More adds. The server caps a page at 50.
export const COLUMN_PAGE_SIZE = 6
export const MAX_COLUMN_PAGE_SIZE = 50

// The board's four stages as a progress bar on each card: how far along the status is.
export const STAGE_INDEX: Record<ApplicationStatus, number> = {
  PENDING: 0,
  APPLIED: 1,
  AWAITING_INTERVIEW: 2,
  ONGOING_INTERVIEW: 2,
  INTERVIEWED: 2,
  SUCCESSFUL: 3,
  UNSUCCESSFUL: 3
}

export const STAGE_LABELS = ['Saved', 'Applied', 'Interviewing', 'Outcome']

// Mirrors the server's STALE_SAVED_JOB_DAYS: a Pending or Applied card unchanged this long shows a nudge.
export const STALE_DAYS = 14

export const UP_NEXT_LIMIT = 2

// The status names the board refetches after anything moves a card.
export const BOARD_REFETCH_QUERIES = ['SavedJobs', 'SavedJobStats', 'SavedJobsUpNext']
