// One-off: removes the ESCO skill vocabulary that a short-lived `pnpm ingest:skills` sync put into
// the Skill table, before the schema migration that drops Skill.escoUri, Job.occupationId and the
// Occupation table. Also clears that sync's Redis keys. Must run BEFORE that migration: the ESCO
// rows are found by their escoUri.
//
// Run: tsx src/scripts/remove-esco-skills.ts                  (dry run — counts only, deletes nothing)
//      DRY_RUN=false tsx src/scripts/remove-esco-skills.ts    (actually deletes)
//
// SAFE: hard delete via raw SQL, by explicit developer request. A soft delete would leave each name
// claimed by a hidden row: Skill.name is unique, so a user who later adds "Python" would be linked
// to the hidden row and their skill would vanish from every query that filters deleted skills.
// Rows a user's profile already points at (UserSkill) are kept.
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { logger } from '../lib/logger'
import { redis } from '../lib/redis'

const prisma = new PrismaClient()
const DRY_RUN = process.env.DRY_RUN !== 'false'
const REDIS_KEY_PATTERN = 'ingest:skills:*'

async function main() {
  logger.info(`Running in ${DRY_RUN ? 'DRY RUN' : 'LIVE'} mode`)

  const [counts] = await prisma.$queryRaw<{ removable: bigint; kept: bigint }[]>`
    SELECT
      count(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM "UserSkill" us WHERE us."skillId" = s.id)) AS removable,
      count(*) FILTER (WHERE EXISTS (SELECT 1 FROM "UserSkill" us WHERE us."skillId" = s.id)) AS kept
    FROM "Skill" s
    WHERE s."escoUri" IS NOT NULL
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
    WHERE s."escoUri" IS NOT NULL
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
