// Rebuilds every profile's skillsText and embedding with the current buildSkillsText. Needed once
// after its wording changed (skill levels, project technologies, desired roles first): a profile is
// otherwise only re-embedded when its owner next edits it. Also clears that user's cached scores.
//
// Needs the ML service running. Updates only skillsText and embedding.
//
// Run: tsx src/scripts/reembed-profiles.ts                 (dry run: counts only, changes nothing)
//      DRY_RUN=false tsx src/scripts/reembed-profiles.ts   (actually updates)
import 'dotenv/config'
import { buildSkillsText, loadProfileForMe } from '../graphql/resolvers/helpers'
import { logger } from '../lib/logger'
import { embed } from '../lib/ml-client'
import { prisma } from '../lib/prisma'
import {
  invalidateMatchScoresForUser,
  invalidateSkillGapsForUser,
  invalidateSkillMatchesForUser,
  redis
} from '../lib/redis'

const DRY_RUN = process.env.DRY_RUN !== 'false'

const NO_PREFERENCES = { desiredRoles: [], preferredIndustries: [] }

async function main() {
  logger.info(`Running in ${DRY_RUN ? 'DRY RUN' : 'LIVE'} mode`)
  const profiles = await prisma.userProfile.findMany({
    where: { deleted: false },
    select: { userId: true, skillsText: true }
  })

  let changed = 0
  let failed = 0
  for (const { userId, skillsText: previousText } of profiles) {
    try {
      const profile = await loadProfileForMe(userId)
      if (!profile) continue
      const skillsText = buildSkillsText({ ...profile, preferences: profile.preferences ?? NO_PREFERENCES })
      if (skillsText === previousText) continue
      changed++
      if (DRY_RUN) continue

      const { embedding } = await embed({ text: skillsText })
      await prisma.userProfile.update({ where: { userId, deleted: false }, data: { skillsText, embedding } })
      await Promise.all([
        invalidateMatchScoresForUser(userId),
        invalidateSkillGapsForUser(userId),
        invalidateSkillMatchesForUser(userId)
      ])
    } catch (error) {
      failed++
      logger.error({ error, userId }, 'Profile failed, skipping it')
    }
  }

  logger.info({ profiles: profiles.length, changed, failed }, DRY_RUN ? 'Profiles that would be re-embedded' : 'Done')
  if (failed > 0) process.exitCode = 1
}

main()
  .catch((error) => {
    logger.error({ error }, 'Re-embedding failed')
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
    redis.disconnect()
  })
