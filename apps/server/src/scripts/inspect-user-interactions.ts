// Read-only: shows logged interactions — the actual signal NCF trains on and the same
// count that drives collaborativeWeight in the hybrid score blend.
//
// Run: npx tsx src/scripts/inspect-user-interactions.ts              (every user)
//      npx tsx src/scripts/inspect-user-interactions.ts <email-or-userId>   (one user)
import 'dotenv/config'
import { blendHybridScore } from '@angkop/shared'
import { PrismaClient } from '@prisma/client'
import { logger } from '../lib/logger'

const prisma = new PrismaClient()

async function inspectUser(userId: string, label: string) {
  const interactions = await prisma.interaction.findMany({
    where: { userId, deleted: false },
    include: { job: { select: { title: true, company: true } } },
    orderBy: { createdAt: 'desc' }
  })

  const countsByEventType: Record<string, number> = {}
  const pointsByEventType: Record<string, number> = {}
  let totalPoints = 0
  for (const interaction of interactions) {
    countsByEventType[interaction.eventType] = (countsByEventType[interaction.eventType] ?? 0) + 1
    pointsByEventType[interaction.eventType] = (pointsByEventType[interaction.eventType] ?? 0) + interaction.weight
    totalPoints += interaction.weight
  }

  const interactionCount = interactions.length
  const collaborativeWeight = blendHybridScore(0, 0, interactionCount).collaborativeWeight

  logger.info(
    { interactionCount, totalPoints, countsByEventType, pointsByEventType, collaborativeWeight },
    `${label} — interaction summary (collaborativeWeight applies to jobs the collaborative model knows, before preference fit)`
  )

  if (interactions.length === 0) {
    logger.info(`${label} — no interactions logged yet`)
    return
  }

  logger.info(`${label} — full log (${interactions.length} rows, newest first):`)
  for (const interaction of interactions) {
    const jobLabel = interaction.job ? `${interaction.job.title} @ ${interaction.job.company}` : interaction.jobId
    logger.info(
      `${interaction.createdAt.toISOString()}  ${interaction.eventType.padEnd(8)} points=${interaction.weight}  ${interaction.platform.padEnd(10)}  ${jobLabel}`
    )
  }
}

async function main() {
  const identifier = process.argv[2]

  if (identifier) {
    const user = await prisma.user.findFirst({
      where: identifier.includes('@') ? { email: identifier, deleted: false } : { id: identifier, deleted: false }
    })
    if (!user) {
      logger.error(`No user found for "${identifier}"`)
      process.exitCode = 1
      return
    }
    logger.info({ id: user.id, email: user.email, name: user.name }, 'User')
    await inspectUser(user.id, user.email)
    return
  }

  const users = await prisma.user.findMany({ where: { deleted: false }, orderBy: { createdAt: 'asc' } })
  logger.info(`No identifier given — inspecting all ${users.length} user(s)`)
  for (const user of users) {
    logger.info({ id: user.id, email: user.email, name: user.name }, 'User')
    await inspectUser(user.id, user.email)
  }
}

main()
  .catch((error) => {
    logger.error({ error }, 'Inspection failed')
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
