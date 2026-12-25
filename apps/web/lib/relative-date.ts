const DAY_MS = 24 * 60 * 60 * 1000
const RELATIVE = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
const ABSOLUTE = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

// "today", "yesterday", "3 days ago", "2 weeks ago", then a plain date past a month, when a
// relative count stops being easier to read than the date itself.
export function formatRelativeDate(iso: string, now: Date = new Date()): string {
  const date = new Date(iso)
  const days = Math.floor((now.getTime() - date.getTime()) / DAY_MS)
  if (days < 7) return RELATIVE.format(-Math.max(0, days), 'day')
  if (days < 30) return RELATIVE.format(-Math.floor(days / 7), 'week')
  return ABSOLUTE.format(date)
}
