// Writes what the collaborative model is trained on to a file: who did what to which job, and the
// semantic scores the quality check compares against. Ids only: no names, emails or profile text.
// The file still describes real people's activity, so it must never be committed or attached to a
// workflow run (the repository is public). Reads only.
//
//   pnpm ncf:export <file>
import 'dotenv/config'
import { writeFile } from 'node:fs/promises'
import { semanticScore, vectorNorm } from '../../lib/cosine'
import { getJobCatalog } from '../../lib/job-catalog'
import { getJobEmbeddings } from '../../lib/job-embeddings'
import { logger } from '../../lib/logger'
import { prisma } from '../../lib/prisma'
import { NCF_MAX_SCORED_USERS } from './constants'

const SCORE_DECIMALS = 6

async function main() {
  const file = process.argv[2]
  if (!file) throw new Error('Usage: pnpm ncf:export <file>')

  const interactions = await prisma.interaction.findMany({
    where: { deleted: false },
    select: { userId: true, jobId: true, weight: true, createdAt: true },
    orderBy: { id: 'asc' }
  })
  const eventsByUser = new Map<string, number>()
  for (const { userId } of interactions) eventsByUser.set(userId, (eventsByUser.get(userId) ?? 0) + 1)
  const mostActiveUserIds = Array.from(eventsByUser)
    .sort(([, a], [, b]) => b - a)
    .slice(0, NCF_MAX_SCORED_USERS)
    .map(([userId]) => userId)

  const [profiles, catalog] = await Promise.all([
    prisma.userProfile.findMany({
      where: { userId: { in: mostActiveUserIds }, deleted: false },
      select: { userId: true, embedding: true }
    }),
    getJobCatalog()
  ])
  const jobs = Array.from(await getJobEmbeddings(catalog.map((job) => job.id)))
  const semanticScores: Record<string, number[]> = {}
  for (const { userId, embedding } of profiles) {
    if (embedding.length === 0) continue
    const norm = vectorNorm(embedding)
    semanticScores[userId] = jobs.map(([, job]) =>
      Number(semanticScore(embedding, norm, job.vector, job.norm).toFixed(SCORE_DECIMALS))
    )
  }

  const data = {
    interactions: interactions.map(({ createdAt, ...interaction }) => ({ ...interaction, at: createdAt.getTime() })),
    jobIds: jobs.map(([jobId]) => jobId),
    semanticScores
  }
  await writeFile(file, JSON.stringify(data), { mode: 0o600 })
  logger.info(
    { interactions: interactions.length, users: eventsByUser.size, liveJobs: jobs.length },
    'Exported activity for training'
  )
}

main()
  .catch((error) => {
    logger.error({ error }, 'Export failed')
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
