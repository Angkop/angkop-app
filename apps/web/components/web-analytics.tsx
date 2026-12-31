'use client'

import { Analytics, type BeforeSendEvent } from '@vercel/analytics/next'

// Only the path is reported: the sign-in callback URL carries session tokens after the # and
// listing filters carry what the user searched for.
function stripUrlParams(event: BeforeSendEvent): BeforeSendEvent {
  const { origin, pathname } = new URL(event.url)
  return { ...event, url: `${origin}${pathname}` }
}

export function WebAnalytics() {
  // Development reports nothing, and its debug script comes from an origin our CSP blocks.
  if (process.env.NODE_ENV !== 'production') return null
  return <Analytics beforeSend={stripUrlParams} />
}
