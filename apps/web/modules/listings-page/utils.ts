import { WORK_SETUP_LABELS, type WorkSetup } from '@angkop/shared'

// URL params are free text, so only a known work setup reaches the API.
export function isWorkSetup(value: string | null | undefined): value is WorkSetup {
  return typeof value === 'string' && value in WORK_SETUP_LABELS
}
