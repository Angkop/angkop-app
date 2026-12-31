import type { ParsedResumeProfile } from '@angkop/shared'
import { redis } from './redis'

const COOLDOWN_SECONDS = Number(process.env.RESUME_USER_COOLDOWN_SECONDS ?? 30)
const GLOBAL_DAILY_SOFT_CAP = Number(process.env.RESUME_GLOBAL_DAILY_SOFT_CAP ?? 800)
const BREAKER_PAUSE_MINUTES = Number(process.env.RESUME_BREAKER_PAUSE_MINUTES ?? 5)
const CACHE_TTL_SECONDS = Number(process.env.RESUME_CACHE_TTL_DAYS ?? 90) * 24 * 60 * 60

const BREAKER_FAILURE_THRESHOLD = 3
const DAY_SECONDS = 60 * 60 * 26 // a couple hours past 24h so the key outlives the Pacific day it names

// Pacific calendar date, since that's when Gemini's free-tier daily quota resets.
function pacificDateKey(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date())
}

function cooldownKey(userId: string) {
  return `resume:cooldown:${userId}`
}
function globalDailyKey() {
  return `resume:global-daily:${pacificDateKey()}`
}
function cacheKey(userId: string, hash: string) {
  return `resume:cache:${userId}:${hash}`
}

const BREAKER_OPEN_KEY = 'resume:breaker:open-until'
const BREAKER_FAIL_KEY = 'resume:breaker:fail-count'

export type QuotaBlock =
  | { kind: 'breaker-open' }
  | { kind: 'cooldown'; retryAfterSeconds: number }
  | { kind: 'global-cap' }

// Call once per request, before deciding to call Gemini. Returns null when clear to proceed. How many
// imports a user gets is not decided here: that is the daily AI allowance in ai-quota.ts.
export async function checkQuota(userId: string): Promise<QuotaBlock | null> {
  const openUntil = await redis.get(BREAKER_OPEN_KEY)
  if (openUntil && Date.now() < Number(openUntil)) {
    return { kind: 'breaker-open' }
  }

  const cooldownTtl = await redis.ttl(cooldownKey(userId))
  if (cooldownTtl > 0) {
    return { kind: 'cooldown', retryAfterSeconds: cooldownTtl }
  }

  const globalCount = await redis.get(globalDailyKey())
  if (Number(globalCount ?? 0) >= GLOBAL_DAILY_SOFT_CAP) return { kind: 'global-cap' }

  return null
}

// Starts the user's cooldown and counts the parse toward the global cap. Call right before the
// Gemini call, so a request that was blocked never counts.
export async function recordParse(userId: string): Promise<void> {
  await Promise.all([
    redis.set(cooldownKey(userId), '1', 'EX', COOLDOWN_SECONDS),
    redis.incr(globalDailyKey()).then(() => redis.expire(globalDailyKey(), DAY_SECONDS))
  ])
}

// Opens after BREAKER_FAILURE_THRESHOLD consecutive Gemini failures, pausing all calls
// for RESUME_BREAKER_PAUSE_MINUTES so a flaky upstream doesn't turn into a call storm.
export async function recordGeminiFailure(): Promise<void> {
  const failures = await redis.incr(BREAKER_FAIL_KEY)
  await redis.expire(BREAKER_FAIL_KEY, 60 * 10)
  if (failures >= BREAKER_FAILURE_THRESHOLD) {
    const openUntil = Date.now() + BREAKER_PAUSE_MINUTES * 60_000
    await redis.set(BREAKER_OPEN_KEY, String(openUntil), 'PX', BREAKER_PAUSE_MINUTES * 60_000)
    await redis.del(BREAKER_FAIL_KEY)
  }
}

export async function recordGeminiSuccess(): Promise<void> {
  await redis.del(BREAKER_FAIL_KEY)
}

export async function getCachedParse(userId: string, textHash: string): Promise<ParsedResumeProfile | null> {
  const cached = await redis.get(cacheKey(userId, textHash))
  return cached ? (JSON.parse(cached) as ParsedResumeProfile) : null
}

export async function setCachedParse(userId: string, textHash: string, parsed: ParsedResumeProfile): Promise<void> {
  await redis.set(cacheKey(userId, textHash), JSON.stringify(parsed), 'EX', CACHE_TTL_SECONDS)
}
