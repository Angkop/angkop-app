import Redis from 'ioredis'
import type { SkillGapResponse, SkillMatchResponse } from '@angkop/shared'
import { logger } from './logger'

export const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379')

const MATCH_SCORE_TTL_SECONDS = 60 * 60 * 24
const SKILL_GAPS_TTL_SECONDS = 60 * 60 * 24
// Fields per HMGET / HSET. A whole catalog in one command grows with every ingested job and
// would eventually trip a managed Redis's request-size limit, so large lists go out in chunks
// (still one pipelined round trip).
const MATCH_SCORE_FIELDS_PER_COMMAND = 1000

// What the cache holds for a (user, job) pair: the two scores the hybrid blend is made of, not
// the blend itself. The blend's weight depends on the user's interaction count, so caching the
// blended score meant every view/save/dismiss had to throw the user's whole cache away. The
// ingredients only change when the profile does (semantic) or the model is retrained
// (collaborative), so the count is read live and applied on every read instead
// (see blendHybridScore in @angkop/shared).
export type MatchScoreComponents = {
  semanticScore: number
  // Null when the collaborative model has never seen this user or this job.
  collaborativeScore: number | null
}

const CACHE_VERSION_TTL_SECONDS = 60 * 60 * 48

// Counts a user's cache invalidations. A computation that started before one would otherwise write
// its outdated result back afterwards, where it would stay for up to 24h.
function cacheVersionKey(userId: string): string {
  return `cache-version:${userId}`
}

async function invalidateForUser(userId: string, key: string): Promise<void> {
  const versionKey = cacheVersionKey(userId)
  await redis.multi().incr(versionKey).expire(versionKey, CACHE_VERSION_TTL_SECONDS).del(key).exec()
}

// Called right after a write, with the version read before computing. If an invalidation came in
// between, what was written is dropped again.
async function dropIfOutdated(userId: string, key: string, versionBefore: string | null): Promise<void> {
  const versionNow = await redis.get(cacheVersionKey(userId))
  if (versionNow !== versionBefore) await redis.del(key)
}

// One hash per user, one field per job, instead of one key per (user, job). Invalidating a
// user is a single DEL rather than a SCAN across every key in Redis, and the key count stays
// at "users" instead of "users x jobs".
function matchScoresCacheKey(userId: string): string {
  // v2: an unknown collaborative score is stored as unknown, not as a neutral 0.5.
  return `match-scores:v2:${userId}`
}

// "<semantic>,<collaborative>", the second part empty when there is no score. Number-to-string
// round-trips exactly in JS, so a cached score reads back bit-identical to what was computed.
function serializeComponents(components: MatchScoreComponents): string {
  return `${components.semanticScore},${components.collaborativeScore ?? ''}`
}

function parseComponents(value: string): MatchScoreComponents | null {
  const [semantic, collaborative] = value.split(',')
  const semanticScore = Number(semantic)
  if (collaborative === undefined || !Number.isFinite(semanticScore)) return null
  if (collaborative === '') return { semanticScore, collaborativeScore: null }
  const collaborativeScore = Number(collaborative)
  if (!Number.isFinite(collaborativeScore)) return null
  return { semanticScore, collaborativeScore }
}

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = []
  for (let start = 0; start < items.length; start += size) {
    chunks.push(items.slice(start, start + size))
  }
  return chunks
}

function matchScoreInFlightKey(userId: string, jobId: string): string {
  return `${userId}:${jobId}`
}

// Two concurrent requests racing the same cache miss (e.g. two browser tabs loading the
// feed at once, or the feed and the match-insight dialog both missing on the same job)
// would otherwise both pay for their own ML call for that job. Keyed by (userId, jobId)
// rather than by batch, since two concurrent callers rarely ask for the exact same job
// list - only the overlapping jobs should be shared, not the whole request.
const inFlightMatchScores = new Map<string, Promise<MatchScoreComponents | undefined>>()

// Looks up every job's cached components for this user in one pipelined HMGET, then hands only
// the cache misses to `computeMissing` so the caller can score them in a single batched ML
// request instead of one request per job - this is what makes a feed-sized job list fast
// on a cold cache. Callers scoring just one job (e.g. the match insight dialog) call this
// with a single-element array instead of keeping a separate single-job code path.
export async function getOrSetMatchScoreComponents(
  userId: string,
  jobIds: string[],
  computeMissing: (missingJobIds: string[]) => Promise<Map<string, MatchScoreComponents>>
): Promise<Map<string, MatchScoreComponents>> {
  if (jobIds.length === 0) return new Map()

  const key = matchScoresCacheKey(userId)
  const readPipeline = redis.pipeline()
  const jobIdChunks = chunk(jobIds, MATCH_SCORE_FIELDS_PER_COMMAND)
  for (const jobIdChunk of jobIdChunks) {
    readPipeline.hmget(key, ...jobIdChunk)
  }
  readPipeline.get(cacheVersionKey(userId))
  const replies = await readPipeline.exec()
  if (!replies) throw new Error('Redis returned no reply for the match score read')

  const versionBefore = replies[jobIdChunks.length][1] as string | null
  const results = new Map<string, MatchScoreComponents>()
  const missingJobIds: string[] = []
  jobIdChunks.forEach((jobIdChunk, chunkIndex) => {
    const [error, values] = replies[chunkIndex]
    if (error) throw error
    jobIdChunk.forEach((jobId, index) => {
      const value = (values as (string | null)[])[index]
      const parsed = value ? parseComponents(value) : null
      if (parsed) {
        results.set(jobId, parsed)
      } else {
        missingJobIds.push(jobId)
      }
    })
  })

  if (missingJobIds.length === 0) return results

  // Jobs another concurrent call is already computing are awaited instead of recomputed;
  // only genuinely new misses start a new batched ML call.
  const toCompute: string[] = []
  const waiters: Promise<void>[] = []
  for (const jobId of missingJobIds) {
    const existing = inFlightMatchScores.get(matchScoreInFlightKey(userId, jobId))
    if (existing) {
      waiters.push(
        existing.then((components) => {
          // Undefined for a job that can't be scored yet (no embedding).
          if (components) results.set(jobId, components)
        })
      )
    } else {
      toCompute.push(jobId)
    }
  }

  if (toCompute.length > 0) {
    const batchPromise = computeMissing(toCompute)
    const ownPromises = new Map<string, Promise<MatchScoreComponents | undefined>>()

    for (const jobId of toCompute) {
      const perJobPromise = batchPromise.then((computed) => computed.get(jobId))
      // Suppresses a Node "unhandled rejection" warning on this specific promise object if
      // no concurrent caller ever awaits it - the real rejection still propagates below via
      // the direct `await batchPromise`, and to any waiter's own `.then()` chain above.
      perJobPromise.catch(() => {})
      const inFlightKey = matchScoreInFlightKey(userId, jobId)
      ownPromises.set(inFlightKey, perJobPromise)
      inFlightMatchScores.set(inFlightKey, perJobPromise)
    }

    try {
      const computed = await batchPromise
      const fields: [string, string][] = []
      for (const [jobId, components] of computed) {
        results.set(jobId, components)
        fields.push([jobId, serializeComponents(components)])
      }
      const writePipeline = redis.pipeline()
      for (const fieldChunk of chunk(fields, MATCH_SCORE_FIELDS_PER_COMMAND)) {
        writePipeline.hset(key, Object.fromEntries(fieldChunk))
      }
      // NX: only the first write starts the clock. Without it, every nightly ingest's new jobs
      // would push the expiry out again and a profile's scores could outlive the 24h bound
      // indefinitely (e.g. across a model retrain).
      writePipeline.expire(key, MATCH_SCORE_TTL_SECONDS, 'NX')
      if (fields.length > 0) {
        await writePipeline.exec()
        await dropIfOutdated(userId, key, versionBefore)
      }
    } finally {
      // Only our own entries: an invalidation may have cleared them and a newer call added its own.
      for (const [inFlightKey, promise] of ownPromises) {
        if (inFlightMatchScores.get(inFlightKey) === promise) inFlightMatchScores.delete(inFlightKey)
      }
    }
  }

  await Promise.all(waiters)

  return results
}

// Called after a profile update, since the skills text feeds the semantic score of every job -
// the next jobMatches query recomputes fresh scores instead of serving up to 24h of stale ones
// from before the edit. Interactions deliberately do NOT call this, because the
// interaction count is applied to the cached components on every read.
export async function invalidateMatchScoresForUser(userId: string): Promise<void> {
  // So the next feed doesn't wait for, and show, a computation based on the old profile.
  for (const inFlightKey of inFlightMatchScores.keys()) {
    if (inFlightKey.startsWith(`${userId}:`)) inFlightMatchScores.delete(inFlightKey)
  }
  await invalidateForUser(userId, matchScoresCacheKey(userId))
}

// v2: each gap now carries its saved jobs and the user's closest skill. Reports cached under the
// old key don't have them, so they are left to expire instead of being read back.
function skillGapsCacheKey(userId: string): string {
  // Bump the version when the cached report's contents change (v3: course thumbnails).
  return `skill-gaps:v3:${userId}`
}

// The skill-gap report calls the ML service and persists a SkillGapRecord per missing
// skill - without this cache, revisiting the page (or any refetch) re-runs both on every
// single request even when nothing about the user's saved jobs or skills has changed.
// Mirrors getOrSetMatchScoreComponents: cache the whole computed report, invalidate explicitly
// wherever its inputs (saved jobs, skills) change, with a 24h TTL as a backstop.
export async function getOrSetSkillGaps(
  userId: string,
  compute: () => Promise<SkillGapResponse>
): Promise<SkillGapResponse> {
  const key = skillGapsCacheKey(userId)
  const [cached, versionBefore] = await redis.mget(key, cacheVersionKey(userId))
  if (cached) return JSON.parse(cached) as SkillGapResponse

  const computed = await compute()
  await redis.set(key, JSON.stringify(computed), 'EX', SKILL_GAPS_TTL_SECONDS)
  await dropIfOutdated(userId, key, versionBefore)
  return computed
}

export async function invalidateSkillGapsForUser(userId: string): Promise<void> {
  await invalidateForUser(userId, skillGapsCacheKey(userId))
}

const SKILL_MATCH_TTL_SECONDS = 60 * 60 * 24

function skillMatchCacheKey(userId: string): string {
  return `skill-match:${userId}`
}

// One ML request covers every uncached job: the comparison is per skill, so the union of their
// skills gives the same answer for each job as asking job by job.
export async function getOrSetSkillMatches(
  userId: string,
  jobs: { id: string; requiredSkills: string[] }[],
  compute: (requiredSkills: string[]) => Promise<SkillMatchResponse>
): Promise<Map<string, SkillMatchResponse>> {
  const results = new Map<string, SkillMatchResponse>()
  if (jobs.length === 0) return results

  const key = skillMatchCacheKey(userId)
  const [cached, versionBefore] = await Promise.all([
    redis.hmget(key, ...jobs.map((job) => job.id)),
    redis.get(cacheVersionKey(userId))
  ])
  const uncached: typeof jobs = []
  const requiredSkills = new Set<string>()
  for (const [index, job] of jobs.entries()) {
    const value = cached[index]
    if (value) {
      results.set(job.id, JSON.parse(value) as SkillMatchResponse)
      continue
    }
    uncached.push(job)
    for (const skill of job.requiredSkills) requiredSkills.add(skill)
  }
  if (uncached.length === 0) return results

  const computed = await compute(Array.from(requiredSkills))
  const matching = new Set(computed.matchingSkills)
  const fields: Record<string, string> = {}
  for (const job of uncached) {
    const result: SkillMatchResponse = { matchingSkills: [], missingSkills: [] }
    for (const skill of job.requiredSkills) {
      ;(matching.has(skill) ? result.matchingSkills : result.missingSkills).push(skill)
    }
    results.set(job.id, result)
    fields[job.id] = JSON.stringify(result)
  }
  await redis.pipeline().hset(key, fields).expire(key, SKILL_MATCH_TTL_SECONDS, 'NX').exec()
  await dropIfOutdated(userId, key, versionBefore)
  return results
}

export async function invalidateSkillMatchesForUser(userId: string): Promise<void> {
  await invalidateForUser(userId, skillMatchCacheKey(userId))
}

redis.on('error', (error) => {
  logger.error({ error }, 'Redis connection error')
})
