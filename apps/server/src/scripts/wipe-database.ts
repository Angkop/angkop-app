// Full wipe: empties every table in the app's own `public` schema (users, profiles, skills, jobs,
// job sections, courses, interactions, saved items, ...) and every app key in Redis (match-score,
// skill-gap and resume caches, ingest locks and cursors), so the app starts from nothing and the
// catalogs are ingested again from scratch. Supabase's own schemas (auth, storage, realtime,
// vault) are left alone: Supabase manages them, and emptying auth would break sign-in.
//
// Run: tsx src/scripts/wipe-database.ts                  (dry run — counts only, deletes nothing)
//      DRY_RUN=false tsx src/scripts/wipe-database.ts    (actually deletes)
//
// SAFE: hard delete (TRUNCATE) via raw SQL, by explicit developer request ("everything in the
// database", 2026-12-25), on pre-launch thesis data with no audit requirement. Soft deletes can't
// give a clean slate: unique keys (User.email, Skill.name, Job platform ids) still apply to
// deleted rows.
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { logger } from '../lib/logger'
import { redis } from '../lib/redis'

const prisma = new PrismaClient()
const DRY_RUN = process.env.DRY_RUN !== 'false'

// Every key prefix the app writes (lib/redis.ts, lib/resume-quota.ts, lib/ai-quota.ts, scripts/ingest, scripts/courses).
const REDIS_KEY_PATTERNS = ['match-score:*', 'match-scores:*', 'skill-gaps:*', 'skill-match:*', 'cache-version:*', 'external-jobs:*', 'resume:*', 'ai-uses:*', 'ingest:*']

async function scanKeys(pattern: string): Promise<string[]> {
  const found: string[] = []
  let cursor = '0'
  do {
    const [next, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 1000)
    cursor = next
    found.push(...keys)
  } while (cursor !== '0')
  return found
}

function quoteIdentifier(name: string): string {
  return `"${name.replace(/"/g, '""')}"`
}

async function main() {
  logger.info(`Running in ${DRY_RUN ? 'DRY RUN' : 'LIVE'} mode`)

  // The app's tables, read from Postgres itself so none is missed. Prisma's own bookkeeping table
  // is kept if it exists.
  const tables = (
    await prisma.$queryRaw<{ tablename: string }[]>`
      SELECT tablename FROM pg_tables
      WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
      ORDER BY tablename`
  ).map((row) => row.tablename)

  const rowCounts: Record<string, number> = {}
  for (const table of tables) {
    const [row] = await prisma.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT count(*) AS count FROM public.${quoteIdentifier(table)}`
    )
    rowCounts[table] = Number(row.count)
  }
  const redisKeys = (await Promise.all(REDIS_KEY_PATTERNS.map(scanKeys))).flat()
  logger.info({ rowCounts, redisKeys: redisKeys.length }, 'Rows and keys that would be deleted')

  if (DRY_RUN) {
    logger.info('DRY_RUN=true — nothing was deleted. Re-run with DRY_RUN=false to actually delete.')
    return
  }

  // One statement for every table, so foreign keys between them never get in the way. Identifiers
  // come from pg_tables, not user input.
  if (tables.length > 0) {
    await prisma.$executeRawUnsafe(
      `TRUNCATE TABLE ${tables.map((table) => `public.${quoteIdentifier(table)}`).join(', ')} RESTART IDENTITY`
    )
  }
  for (let start = 0; start < redisKeys.length; start += 500) {
    await redis.del(...redisKeys.slice(start, start + 500))
  }
  logger.info({ tablesEmptied: tables.length, redisKeysDeleted: redisKeys.length }, 'Database wiped')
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
