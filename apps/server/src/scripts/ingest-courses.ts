// Nightly course sync: reads the Microsoft Learn catalog (~1,000 learning paths and courses),
// embeds new or changed ones, and soft-deletes ones it no longer lists. Skill gaps are matched to
// these courses by embedding (lib/course-match.ts). Run by .github/workflows/ingest-jobs.yml after
// the job ingest, and by hand with:
//
//   pnpm ingest:courses             one real run
//   pnpm ingest:courses --dry-run   fetch and report only — no writes, no embeddings
//
// INGEST_DRY_RUN=true is the same as --dry-run; INGEST_ENABLED=false turns the run off.
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { logger } from '../lib/logger'
import { embed } from '../lib/ml-client'
import { redis } from '../lib/redis'
import { MICROSOFT_LEARN_PROVIDER } from './courses/constants'
import { IngestCoursesService } from './courses/ingest-courses-service'
import { fetchMicrosoftLearnCourses } from './courses/microsoft-learn'

const prisma = new PrismaClient()

const dryRun = process.argv.includes('--dry-run') || process.env.INGEST_DRY_RUN === 'true'

async function main() {
  if (process.env.INGEST_ENABLED === 'false') {
    logger.warn('Course ingest is turned off (INGEST_ENABLED=false)')
    return
  }
  const service = new IngestCoursesService({
    prisma,
    redis,
    logger,
    embed,
    sources: [{ provider: MICROSOFT_LEARN_PROVIDER, fetch: fetchMicrosoftLearnCourses }]
  })
  const { status } = await service.execute({ dryRun })
  if (status === 'failed' || status === 'partial') process.exitCode = 1
}

main()
  .catch((error) => {
    logger.error({ error }, 'Course ingest crashed')
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
    redis.disconnect()
  })
