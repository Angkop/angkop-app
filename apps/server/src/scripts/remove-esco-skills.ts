// One-off: removes the ESCO skill vocabulary that a short-lived `pnpm ingest:skills` sync put into
// the Skill table on 2026-12-25, and that sync's Redis keys. The migration that dropped
// Skill.escoUri ran first, so the ESCO rows are found another way: the reset just before emptied
// Skill, and the only other code that creates skills (the profile save) always links them to a
// profile through UserSkill. So an ESCO row is one created while the sync ran that no UserSkill
// points at.
//
// Run: tsx src/scripts/remove-esco-skills.ts                  (dry run — counts only, deletes nothing)
//      DRY_RUN=false tsx src/scripts/remove-esco-skills.ts    (actually deletes)
//
// SAFE: hard delete via raw SQL, by explicit developer request. A soft delete would leave each name
// claimed by a hidden row: Skill.name is unique, so a user who later adds "Python" would be linked
// to the hidden row and their skill would vanish from every query that filters deleted skills.
// Rows a user's profile points at (UserSkill, deleted or not) are kept.
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { logger } from '../lib/logger'
import { redis } from '../lib/redis'

const prisma = new PrismaClient()
const DRY_RUN = process.env.DRY_RUN !== 'false'
const REDIS_KEY_PATTERN = 'ingest:skills:*'
// When the ESCO sync ran (both attempts), with a margin on each side.
const SYNC_STARTED_AT = new Date('2026-12-25T08:23:00Z')
const SYNC_STOPPED_AT = new Date('2026-12-25T08:39:00Z')

async function main() {
  logger.info(`Running in ${DRY_RUN ? 'DRY RUN' : 'LIVE'} mode`)

  const [counts] = await prisma.$queryRaw<{ removable: bigint; kept: bigint }[]>`
    SELECT
      count(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM "UserSkill" us WHERE us."skillId" = s.id)) AS removable,
      count(*) FILTER (WHERE EXISTS (SELECT 1 FROM "UserSkill" us WHERE us."skillId" = s.id)) AS kept
    FROM "Skill" s
    WHERE s."createdAt" >= ${SYNC_STARTED_AT} AND s."createdAt" < ${SYNC_STOPPED_AT}
  `
  const redisKeys = await redis.keys(REDIS_KEY_PATTERN)
  logger.info(
    {
      escoSkillsToDelete: Number(counts.removable),
      escoSkillsKeptBecauseAUserHasThem: Number(counts.kept),
      redisKeys
    },
    'ESCO data that would be removed'
  )

  if (DRY_RUN) {
    logger.info('DRY_RUN=true — nothing was deleted. Re-run with DRY_RUN=false to actually delete.')
    return
  }

  const deleted = await prisma.$executeRaw`
    DELETE FROM "Skill" s
    WHERE s."createdAt" >= ${SYNC_STARTED_AT} AND s."createdAt" < ${SYNC_STOPPED_AT}
      AND NOT EXISTS (SELECT 1 FROM "UserSkill" us WHERE us."skillId" = s.id)
  `
  if (redisKeys.length > 0) await redis.del(...redisKeys)
  logger.info({ escoSkillsDeleted: deleted, redisKeysDeleted: redisKeys.length }, 'ESCO data removed')
}

main()
  .catch((error) => {
    logger.error({ error }, 'Removing ESCO data failed')
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
    redis.disconnect()
  })
