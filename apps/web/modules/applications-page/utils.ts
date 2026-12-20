import type { ApplicationStatus, SavedJobSortField } from '@angkop/shared'
import { STATUS_ORDER } from './constants'

const STATUS_SET = new Set<string>(STATUS_ORDER)

// Select controls hand back plain strings; this narrows one to a status without a cast.
export function isApplicationStatus(value: string): value is ApplicationStatus {
  return STATUS_SET.has(value)
}

const SORT_FIELDS = new Set<string>(['SAVED_AT', 'INTERVIEW_DATE'] satisfies SavedJobSortField[])

// The table's sort key is a plain string; only these two are sorted on the server.
export function isSavedJobSortField(value: string): value is SavedJobSortField {
  return SORT_FIELDS.has(value)
}
