import moment from 'moment-timezone'
import { MONTH_YEAR_FORMAT } from '@/constants/date'

// Profile dates are the first of a month, stored as UTC midnight, so they are read in UTC too.
export function formatMonthYear(iso: string): string {
  return moment.utc(iso).format(MONTH_YEAR_FORMAT)
}

export function formatExperiencePeriod(startDate: string, endDate: string | null, current: boolean): string {
  const start = formatMonthYear(startDate)
  const end = current || !endDate ? 'Present' : formatMonthYear(endDate)
  return `${start} - ${end}`
}

export function formatEducationPeriod(startYear: number | null, endYear: number | null): string {
  if (startYear && endYear) return `${startYear} - ${endYear}`
  if (startYear) return `${startYear} - Present`
  return endYear ? String(endYear) : ''
}

export function formatSalaryRange(min: number | null, max: number | null): string | null {
  if (min == null && max == null) return null
  const format = (value: number) => `₱${value.toLocaleString('en-PH')}`
  if (min != null && max != null) return `${format(min)} - ${format(max)}`
  return min != null ? `From ${format(min)}` : `Up to ${format(max as number)}`
}
