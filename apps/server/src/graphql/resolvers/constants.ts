import { JOB_FACTS_SELECT } from '../../lib/preference-fit'
import { INTERACTION_EVENT_TYPES, type ApplicationStatus, type InteractionEventType } from '@angkop/shared'

export const VALID_EVENT_TYPES: InteractionEventType[] = INTERACTION_EVENT_TYPES
export const DEFAULT_INTERACTION_HISTORY_PAGE_SIZE = 20
export const MAX_INTERACTION_HISTORY_PAGE_SIZE = 50
export const DEFAULT_JOB_MATCHES_PAGE_SIZE = 20
export const MAX_JOB_MATCHES_PAGE_SIZE = 50
export const DEFAULT_SKILL_GAPS_PAGE_SIZE = 10
export const MAX_SKILL_GAPS_PAGE_SIZE = 50
export const DEFAULT_SAVED_JOBS_PAGE_SIZE = 10
export const MAX_SAVED_JOBS_PAGE_SIZE = 50
// The Job columns a saved job's response reads. Leaves out `embedding`: 384 floats per row (about
// 6x the rest of the row) that nothing built from a saved job uses, so `include: { job: true }`
// was shipping them from Postgres on every saved-jobs page and every saved-job mutation.
export const SAVED_JOB_JOB_SELECT = {
  id: true,
  platformJobId: true,
  platform: true,
  title: true,
  company: true,
  description: true,
  requiredSkills: true,
  url: true,
  sourceName: true,
  // What preference fit compares, so a saved job scores the same as in the feed.
  ...JOB_FACTS_SELECT
} as const
// Mirrors apps/web's application-stats-row.tsx IN_PROGRESS_STATUSES — kept here too since
// savedJobStats computes the same breakdown server-side.
export const IN_PROGRESS_SAVED_JOB_STATUSES: ApplicationStatus[] = [
  'APPLIED',
  'AWAITING_INTERVIEW',
  'ONGOING_INTERVIEW',
  'INTERVIEWED'
]

// A Pending or Applied job with no change for this long shows in the Applications page's Up next.
export const STALE_SAVED_JOB_DAYS = 14
export const DEFAULT_UP_NEXT_LIMIT = 2
export const MAX_UP_NEXT_LIMIT = 5
