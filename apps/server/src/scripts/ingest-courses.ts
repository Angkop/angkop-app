// Nightly course sync: reads the public course catalogs below, embeds new or changed courses, and
// soft-deletes ones a catalog no longer lists. Skill gaps are matched to these courses by embedding
// (lib/course-match.ts). Run by .github/workflows/ingest-jobs.yml after the job ingest, and by hand:
//
//   pnpm ingest:courses                                    one real run
//   pnpm ingest:courses --dry-run                          fetch and report only — no writes, no embeddings
//   pnpm ingest:courses --full                             read every Open Textbook Library page (~7 hours)
//   pnpm ingest:courses --provider="Microsoft Learn"       one catalog only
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
  const service = new IngestCoursesService({ prisma, redis, logger, embed, sources: SOURCES })
  const { status } = await service.execute({ dryRun, full, onlyProvider })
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
