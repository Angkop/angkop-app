// Nightly course sync: reads the public course catalogs below, embeds new or changed courses, and
// soft-deletes ones a catalog no longer lists. Skill gaps are matched to these courses by embedding
// (lib/course-match.ts). Run by .github/workflows/ingest-jobs.yml after the job ingest, and by hand:
//
//   pnpm ingest:courses                                    one real run
//   pnpm ingest:courses --dry-run                          fetch and report only — no writes, no embeddings
//   pnpm ingest:courses --full                             read every Open Textbook Library page (~7 hours)
//   pnpm ingest:courses --provider="Microsoft Learn"       one catalog only
//   pnpm ingest:courses --cap="Microsoft Learn=1000"       take at most this many from a catalog this
//                                                          run (repeatable; spread across the catalog)
//
// Catalogs: Microsoft Learn (courses, learning paths, modules), free-programming-books (CC BY 4.0),
// OpenStax and Open Textbook Library (open textbooks, every subject). See scripts/courses/constants.ts.
//
// INGEST_DRY_RUN=true is the same as --dry-run; INGEST_ENABLED=false turns the run off.
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { logger } from '../lib/logger'
import { embed } from '../lib/ml-client'
import { redis } from '../lib/redis'
import {
  FREE_PROGRAMMING_BOOKS_MIN_CATALOG_SIZE,
  FREE_PROGRAMMING_BOOKS_PROVIDER,
  MICROSOFT_LEARN_MIN_CATALOG_SIZE,
  MICROSOFT_LEARN_PROVIDER,
  OPEN_TEXTBOOK_LIBRARY_PAGE_GAP_MS,
  OPEN_TEXTBOOK_LIBRARY_PAGES_PER_RUN,
  OPEN_TEXTBOOK_LIBRARY_PROVIDER,
  OPENSTAX_MIN_CATALOG_SIZE,
  OPENSTAX_PROVIDER
} from './courses/constants'
import { fetchFreeProgrammingBooksCourses } from './courses/free-programming-books'
import { IngestCoursesService } from './courses/ingest-courses-service'
import { fetchMicrosoftLearnCourses } from './courses/microsoft-learn'
import { fetchOpenTextbookLibraryPage } from './courses/open-textbook-library'
import { fetchOpenStaxBooks } from './courses/openstax'
import type { CourseSource } from './courses/types'

const SOURCES: CourseSource[] = [
  {
    kind: 'full',
    provider: MICROSOFT_LEARN_PROVIDER,
    minCatalogSize: MICROSOFT_LEARN_MIN_CATALOG_SIZE,
    fetch: fetchMicrosoftLearnCourses
  },
  {
    kind: 'full',
    provider: FREE_PROGRAMMING_BOOKS_PROVIDER,
    minCatalogSize: FREE_PROGRAMMING_BOOKS_MIN_CATALOG_SIZE,
    fetch: fetchFreeProgrammingBooksCourses
  },
  { kind: 'full', provider: OPENSTAX_PROVIDER, minCatalogSize: OPENSTAX_MIN_CATALOG_SIZE, fetch: fetchOpenStaxBooks },
  {
    kind: 'paged',
    provider: OPEN_TEXTBOOK_LIBRARY_PROVIDER,
    pagesPerRun: OPEN_TEXTBOOK_LIBRARY_PAGES_PER_RUN,
    pageGapMs: OPEN_TEXTBOOK_LIBRARY_PAGE_GAP_MS,
    fetchPage: fetchOpenTextbookLibraryPage
  }
]

const prisma = new PrismaClient()

const dryRun = process.argv.includes('--dry-run') || process.env.INGEST_DRY_RUN === 'true'
const full = process.argv.includes('--full')
const onlyProvider = process.argv.find((arg) => arg.startsWith('--provider='))?.slice('--provider='.length)

// --cap="Provider=N", repeatable. Null when one is malformed.
function parseCaps(): Record<string, number> | null {
  const caps: Record<string, number> = {}
  for (const arg of process.argv.filter((value) => value.startsWith('--cap='))) {
    const raw = arg.slice('--cap='.length)
    const split = raw.lastIndexOf('=')
    const provider = raw.slice(0, split)
    const count = Number(raw.slice(split + 1))
    if (split <= 0 || !Number.isInteger(count) || count < 0) {
      logger.error(`--cap must look like --cap="Microsoft Learn=1000", got "${raw}"`)
      return null
    }
    caps[provider] = count
  }
  return caps
}

async function main() {
  if (process.env.INGEST_ENABLED === 'false') {
    logger.warn('Course ingest is turned off (INGEST_ENABLED=false)')
    return
  }
  if (onlyProvider && !SOURCES.some((source) => source.provider === onlyProvider)) {
    logger.error(`Unknown --provider "${onlyProvider}". Use one of: ${SOURCES.map((source) => source.provider).join(', ')}`)
    process.exitCode = 1
    return
  }
  const caps = parseCaps()
  if (caps === null) {
    process.exitCode = 1
    return
  }
  const unknown = Object.keys(caps).filter((provider) => !SOURCES.some((source) => source.provider === provider))
  if (unknown.length > 0) {
    logger.error(`Unknown --cap provider "${unknown.join('", "')}"`)
    process.exitCode = 1
    return
  }
  const service = new IngestCoursesService({ prisma, redis, logger, embed, sources: SOURCES })
  const { status } = await service.execute({ dryRun, full, onlyProvider, caps })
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
