// Nightly job refresh: removes listings their source no longer lists, then ingests up to 20 new
// Philippine listings per PH source plus 20 international listings in total (RemoteOK and
// Arbeitnow, see ingest/ingest-jobs-service.ts). Run by .github/workflows/ingest-jobs.yml at
// 11:30pm PHT, and by hand with:
//
//   pnpm ingest:jobs                        one real run
//   pnpm ingest:jobs --dry-run              fetch and report only — no writes, no embeddings
//   pnpm ingest:jobs --source=greenhouse    one source only (headcountlabs | greenhouse | lever |
//                                           ashby | workable | manatal | recruitee | teamtailor |
//                                           pinpoint | bamboohr | rippling | remoteok | arbeitnow)
//   pnpm ingest:jobs --scope=international  one group of sources only (ph | international)
//   pnpm ingest:jobs --full                 ignore every cap (backfill)
//   pnpm ingest:jobs --per-source=100       a different PH per-source cap for this run
//   pnpm ingest:jobs --international=100    a different shared international cap for this run
//   pnpm ingest:jobs --ph-total=1800        one cap shared by all PH sources for this run
//   pnpm ingest:international               international only, 100 listings (one-off backfill)
//
// INGEST_DRY_RUN=true is the same as --dry-run; INGEST_ENABLED=false turns the run off.
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { logger } from '../lib/logger'
import { embed } from '../lib/ml-client'
import { redis } from '../lib/redis'
import { IngestJobsService, SOURCE_NAMES, SOURCE_SCOPES } from './ingest/ingest-jobs-service'
import type { SourceScope } from './ingest/ingest-jobs-service'

const prisma = new PrismaClient()

function argValue(name: string): string | undefined {
  return process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(`--${name}=`.length)
}

function isScope(value: string): value is SourceScope {
  return SOURCE_SCOPES.some((scope) => scope === value)
}

function parseCap(name: string): number | undefined | null {
  const raw = argValue(name)
  if (raw === undefined) return undefined
  const cap = Number(raw)
  if (Number.isInteger(cap) && cap >= 1) return cap
  logger.error(`--${name} must be a whole number of 1 or more, got "${raw}"`)
  return null
}

const onlySource = argValue('source')
const scopeArg = argValue('scope')
const dryRun = process.argv.includes('--dry-run') || process.env.INGEST_DRY_RUN === 'true'
const full = process.argv.includes('--full')

async function main() {
  if (process.env.INGEST_ENABLED === 'false') {
    logger.warn('Job ingest is turned off (INGEST_ENABLED=false)')
    return
  }
  const perSourceCap = parseCap('per-source')
  const internationalCap = parseCap('international')
  const phTotalCap = parseCap('ph-total')
  if (perSourceCap === null || internationalCap === null || phTotalCap === null) {
    process.exitCode = 1
    return
  }
  const onlyScope = scopeArg === undefined || !isScope(scopeArg) ? undefined : scopeArg
  if (scopeArg !== undefined && onlyScope === undefined) {
    logger.error(`Unknown --scope "${scopeArg}". Use one of: ${SOURCE_SCOPES.join(', ')}`)
    process.exitCode = 1
    return
  }
  if (onlySource && !SOURCE_NAMES.includes(onlySource)) {
    logger.error(`Unknown --source "${onlySource}". Use one of: ${SOURCE_NAMES.join(', ')}`)
    process.exitCode = 1
    return
  }

  const service = new IngestJobsService({
    prisma,
    redis,
    logger,
    embed,
    webUrl: process.env.WEB_URL ?? 'http://localhost:3000'
  })
  const { status } = await service.execute({
    dryRun,
    onlySource,
    onlyScope,
    full,
    perSourceCap,
    internationalCap,
    phTotalCap
  })
  // A skipped run (another one holds the lock) is not a failure; anything that went wrong is,
  // so the workflow run shows up red.
  if (status === 'failed' || status === 'partial') process.exitCode = 1
}

main()
  .catch((error) => {
    logger.error({ error }, 'Ingest crashed')
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
    redis.disconnect()
  })
