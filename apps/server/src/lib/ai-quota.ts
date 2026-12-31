// The daily allowance of AI uses each user gets, shared by every feature that calls Gemini.
import type { AiUsage } from '@angkop/shared'

const HOUR_MS = 60 * 60 * 1000
const COUNT_TTL_SECONDS = 60 * 60 * 26 // a couple hours past 24h so the key outlives the Pacific day it names

const pacificDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' })
const pacificHour = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles',
  hour: 'numeric',
  hourCycle: 'h23'
})
const manilaDateTime = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Manila',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit'
})

// The next midnight in Pacific time, when Gemini's free-tier quota resets. Stepping by the hour
// keeps it right on the days the clocks change.
export function nextResetAt(now: number): Date {
  let time = (Math.floor(now / HOUR_MS) + 1) * HOUR_MS
  while (Number(pacificHour.format(time)) !== 0) time += HOUR_MS
  return new Date(time)
}

// Its message is written for the user, so callers can show it as is.
export class AiLimitError extends Error {
  constructor(limit: number, resetAt: Date) {
    super(
      `You have reached your limit of ${limit} AI uses per day, shared by all AI features. ` +
        `It resets on ${manilaDateTime.format(resetAt)} Philippine time.`
    )
    this.name = 'AiLimitError'
  }
}

export function parseEmailList(value: string | undefined): Set<string> {
  return new Set(
    (value ?? '')
      .split(',')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean)
  )
}

type AiQuotaOptions = {
  limit: number
  isUnlimited: (userId: string) => Promise<boolean>
  // Adds one to the count and returns the new total.
  increment: (key: string, ttlSeconds: number) => Promise<number>
  decrement: (key: string) => Promise<void>
  // The current count, 0 when nothing was used.
  read: (key: string) => Promise<number>
  now?: () => number
}

function usesKey(userId: string, time: number): string {
  return `ai-uses:${userId}:${pacificDate.format(time)}`
}

export function createAiQuota({ limit, isUnlimited, increment, decrement, read, now = Date.now }: AiQuotaOptions) {
  // Runs one AI request against the user's allowance. The use is taken before the request, so
  // simultaneous requests can't slip past the limit, and given back if the request fails.
  async function withAiUse<T>(userId: string, request: () => Promise<T>): Promise<T> {
    if (await isUnlimited(userId)) return request()

    const startedAt = now()
    const key = usesKey(userId, startedAt)
    const used = await increment(key, COUNT_TTL_SECONDS)
    if (used > limit) {
      await decrement(key)
      throw new AiLimitError(limit, nextResetAt(startedAt))
    }

    try {
      return await request()
    } catch (error) {
      await decrement(key)
      throw error
    }
  }

  // Null for a user with no daily limit. Reading it never takes a use.
  async function getAiUsage(userId: string): Promise<AiUsage | null> {
    if (await isUnlimited(userId)) return null

    const time = now()
    const used = await read(usesKey(userId, time))
    return { limit, remaining: Math.max(0, limit - used), resetsAt: nextResetAt(time).toISOString() }
  }

  return { withAiUse, getAiUsage }
}
