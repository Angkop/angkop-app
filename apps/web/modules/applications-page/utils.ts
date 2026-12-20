import type { ApplicationStatus } from '@angkop/shared'
import { STATUS_ORDER } from './constants'

const STATUS_SET = new Set<string>(STATUS_ORDER)

// Select controls hand back plain strings; this narrows one to a status without a cast.
export function isApplicationStatus(value: string): value is ApplicationStatus {
  return STATUS_SET.has(value)
}
