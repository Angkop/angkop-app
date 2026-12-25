import moment from 'moment-timezone'
import { INTERACTION_EVENT_TYPES, type InteractionEventType, type InteractionHistoryItem } from '@angkop/shared'
import { MANILA_TIMEZONE } from '@/constants/date'

export type HistoryDay = {
  // Manila calendar day, YYYY-MM-DD: the group key and the `dateTime` of its <time>.
  day: string
  items: InteractionHistoryItem[]
  counts: { eventType: InteractionEventType; count: number }[]
}

// The server returns events newest first, so days come out newest first and each day's events
// keep that order. Only the current page is grouped: a busy day can continue on the next page.
export function groupByDay(items: InteractionHistoryItem[]): HistoryDay[] {
  const days = new Map<string, InteractionHistoryItem[]>()
  for (const item of items) {
    const day = moment(item.createdAt).tz(MANILA_TIMEZONE).format('YYYY-MM-DD')
    const group = days.get(day)
    if (group) group.push(item)
    else days.set(day, [item])
  }

  return Array.from(days, ([day, dayItems]) => {
    const tally = new Map<InteractionEventType, number>()
    for (const item of dayItems) tally.set(item.eventType, (tally.get(item.eventType) ?? 0) + 1)
    const counts: HistoryDay['counts'] = []
    for (const eventType of INTERACTION_EVENT_TYPES) {
      const count = tally.get(eventType)
      if (count) counts.push({ eventType, count })
    }
    return { day, items: dayItems, counts }
  })
}
