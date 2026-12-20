import { APPLICATION_STATUS_LABELS, type ApplicationStatus } from '@angkop/shared'

export const STATUS_ORDER: ApplicationStatus[] = [
  'PENDING',
  'APPLIED',
  'AWAITING_INTERVIEW',
  'ONGOING_INTERVIEW',
  'INTERVIEWED',
  'SUCCESSFUL',
  'UNSUCCESSFUL'
]

export const PAGE_SIZE = 5

export const STATUS_OPTIONS = STATUS_ORDER.map((status) => ({
  value: status,
  label: APPLICATION_STATUS_LABELS[status]
}))
