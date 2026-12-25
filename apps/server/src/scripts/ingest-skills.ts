// Nightly ESCO sync: brings in ESCO occupations (with their essential/optional skills) and the
// skills they list, ~300 occupations per run, resuming where the last run stopped. Run by
// .github/workflows/ingest-jobs.yml before the job ingest, and by hand with:
//
//   pnpm ingest:skills              one real run
//   pnpm ingest:skills --dry-run    read one ESCO page and report only — no writes, no embeddings
//   pnpm ingest:skills --full       walk all of ESCO in one run (~3,000 occupations, about an hour)
//
// INGEST_DRY_RUN=true is the same as --dry-run; INGEST_ENABLED=false turns the run off.
// Data: ESCO, European Commission (https://esco.ec.europa.eu), free to reuse.
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { logger } from '../lib/logger'
import { embed } from '../lib/ml-client'
import { redis } from '../lib/redis'
import { fetchEscoOccupationPage } from './skills/esco'
import { IngestSkillsService } from './skills/ingest-skills-service'

const prisma = new PrismaClient()

const dryRun = process.argv.includes('--dry-run') || process.env.INGEST_DRY_RUN === 'true'
const full = process.argv.includes('--full')

async function main() {
  if (process.env.INGEST_ENABLED === 'false') {
    logger.warn('Skills ingest is turned off (INGEST_ENABLED=false)')
    return
  }
  const service = new IngestSkillsService({
    prisma,
    redis,
    logger,
    embed,
    fetchPage: fetchEscoOccupationPage
  })
  const { status } = await service.execute({ dryRun, full })
  if (status === 'failed' || status === 'partial') process.exitCode = 1
}

main()
  .catch((error) => {
    logger.error({ error }, 'Skills ingest crashed')
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
    redis.disconnect()
  })
