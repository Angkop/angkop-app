import { APPLICATION_STATUS_ORDER, type ApplicationStatus } from '@angkop/shared'

export function isApplicationStatus(value: string): value is ApplicationStatus {
  return APPLICATION_STATUS_ORDER.some((status) => status === value)
}
