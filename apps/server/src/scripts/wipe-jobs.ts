// One-off: hides every job listing so the catalog can be rebuilt from the Philippine-only
// sources. Soft delete only (`deleted: true`); no row is removed, so it can be undone with a
// plain update if needed. Also clears the cached match scores, which point at the old jobs.
//
// After it runs, the nightly ingest refills the catalog (20 per source per night), and
// `pnpm ingest:jobs --full` refills it in one go. A wiped listing that is still in its source's
// feed is revived by the ingest rather than created twice.
//
// Saved and tracked jobs are hidden too, so users lose those entries from their lists. The dry
// run reports how many that is before anything changes.
//
// Run: pnpm wipe:jobs                    (dry run — counts only, changes nothing)
//      DRY_RUN=false pnpm wipe:jobs      (actually soft-deletes)
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { logger } from '../lib/logger'
import { redis } from '../lib/redis'

const prisma = new PrismaClient()
const DRY_RUN = process.env.DRY_RUN !== 'false'

// The per-user match-score caches; same patterns reset-all-data.ts clears.
const REDIS_KEY_PATTERNS = ['match-score:*', 'match-scores:*']

async function scanKeys(pattern: string): Promise<string[]> {
  const found: string[] = []
  let cursor = '0'
  do {
    const [nextCursor, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 500)
    cursor = nextCursor
    found.push(...keys)
  } while (cursor !== '0')
  return found
}

async function main() {
  logger.info(`Running in ${DRY_RUN ? 'DRY RUN' : 'LIVE'} mode`)

  const [bySource, savedJobs, cacheKeys] = await Promise.all([
    prisma.job.groupBy({ by: ['sourceName'], where: { deleted: false }, _count: true }),
    prisma.savedJob.count({ where: { deleted: false, job: { deleted: false } } }),
    Promise.all(REDIS_KEY_PATTERNS.map(scanKeys)).then((lists) => lists.flat())
  ])
  const liveJobs = bySource.reduce((total, row) => total + row._count, 0)

  logger.info(
    {
      liveJobs,
      bySource: Object.fromEntries(bySource.map((row) => [row.sourceName ?? '(none)', row._count])),
      savedOrTrackedJobsHidden: savedJobs,
      matchScoreCacheKeys: cacheKeys.length
    },
    'Jobs that would be soft-deleted'
  )

  if (DRY_RUN) {
    logger.info('DRY_RUN=true — nothing was changed. Re-run with DRY_RUN=false to actually soft-delete.')
    return
  }

  const result = await prisma.job.updateMany({ where: { deleted: false }, data: { deleted: true } })
  if (cacheKeys.length > 0) await redis.del(...cacheKeys)

  logger.info(
    { jobsSoftDeleted: result.count, matchScoreCacheKeysCleared: cacheKeys.length },
    'Wipe complete — run `pnpm ingest:jobs --full` to refill from the Philippine sources'
  )
}

main()
  .catch((error) => {
    logger.error({ error }, 'Wipe failed')
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
    redis.disconnect()
  })
