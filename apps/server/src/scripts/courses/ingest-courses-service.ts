import { randomUUID } from 'node:crypto'
import type { Redis } from 'ioredis'
import type { Logger } from 'pino'
import type { PrismaClient } from '@prisma/client'
import type { EmbedRequest, EmbedResponse } from '@angkop/shared'
import { EMBEDDING_DIMENSIONS } from '@angkop/shared'
import {
  COURSE_STALE_MIN_CATALOG_SIZE,
  COURSES_LOCK_KEY,
  COURSES_LOCK_TTL_SECONDS,
  MAX_CONSECUTIVE_EMBED_FAILURES
} from './constants'
import { withRetry } from '../ingest/retry'
import type { CatalogCourse } from './microsoft-learn'

export type CourseSource = {
  provider: string
  fetch: () => Promise<CatalogCourse[]>
}

export type IngestCoursesDeps = {
  prisma: PrismaClient
  redis: Redis
  logger: Logger
  embed: (request: EmbedRequest) => Promise<EmbedResponse>
  sources: CourseSource[]
}

export type IngestCoursesOptions = {
  dryRun: boolean
}

export type IngestCoursesStats = {
  fetched: number
  created: number
  updated: number
  unchanged: number
  embedded: number
  removed: number
  failed: number
}

export type IngestCoursesResult = {
  status: 'ok' | 'partial' | 'failed' | 'skipped'
  stats: IngestCoursesStats
}

type StoredCourse = {
  title: string
  description: string | null
  url: string
  sourceUpdatedAt: string | null
  deleted: boolean
  hasEmbedding: boolean
}

// Text a course is embedded from, and compared against a skill name.
export function courseEmbeddingText(course: Pick<CatalogCourse, 'title' | 'description'>): string {
  return course.description ? `${course.title}. ${course.description}` : course.title
}

// Syncs public course catalogs into Course. Courses that are new or changed are embedded; ones a
// catalog no longer lists are soft-deleted. A catalog that fails to load leaves its stored
// courses as they are.
export class IngestCoursesService {
  constructor(private readonly deps: IngestCoursesDeps) {}

  async execute(options: IngestCoursesOptions): Promise<IngestCoursesResult> {
    const { logger, redis } = this.deps
    const startedAt = new Date()
    const stats: IngestCoursesStats = {
      fetched: 0,
      created: 0,
      updated: 0,
      unchanged: 0,
      embedded: 0,
      removed: 0,
      failed: 0
    }
    logger.info({ startedAt: startedAt.toISOString(), ...options }, 'Course ingest started')

    const lockToken = randomUUID()
    const locked = await redis.set(COURSES_LOCK_KEY, lockToken, 'EX', COURSES_LOCK_TTL_SECONDS, 'NX')
    if (locked !== 'OK') {
      logger.warn('Course ingest skipped: a previous run is still going')
      return { status: 'skipped', stats }
    }

    let status: IngestCoursesResult['status'] = 'ok'
    try {
      const results = await Promise.all(this.deps.sources.map((source) => this.ingestSource(source, options, stats)))
      if (results.every((result) => result === 'failed')) status = 'failed'
      else if (results.some((result) => result !== 'ok')) status = 'partial'
    } catch (error) {
      logger.error({ error }, 'Course ingest failed')
      status = 'failed'
    } finally {
      await redis.eval(
        "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) end return 0",
        1,
        COURSES_LOCK_KEY,
        lockToken
      )
      const finishedAt = new Date()
      const summary = {
        status,
        durationMs: finishedAt.getTime() - startedAt.getTime(),
        dryRun: options.dryRun,
        ...stats
      }
      if (status === 'ok') logger.info(summary, 'Course ingest finished')
      else logger.error(summary, 'Course ingest finished with problems')
    }
    return { status, stats }
  }

  private async ingestSource(
    source: CourseSource,
    options: IngestCoursesOptions,
    stats: IngestCoursesStats
  ): Promise<IngestCoursesResult['status']> {
    const { prisma, embed, logger } = this.deps

    let courses: CatalogCourse[]
    try {
      courses = await source.fetch()
    } catch (error) {
      logger.error({ error, provider: source.provider }, 'Course catalog failed, keeping stored courses')
      return 'failed'
    }
    stats.fetched += courses.length
    logger.info({ provider: source.provider, fetched: courses.length }, 'Course catalog fetched')

    // SAFE: deliberately includes deleted rows, so a course that reappears in its catalog is
    // revived in place instead of hitting the (provider, externalId) unique key.
    const stored = await prisma.course.findMany({
      where: { provider: source.provider },
      select: {
        externalId: true,
        title: true,
        description: true,
        url: true,
        sourceUpdatedAt: true,
        deleted: true,
        embedding: true
      }
    })
    const storedById = new Map<string, StoredCourse>(
      stored.map((row) => [
        row.externalId,
        {
          title: row.title,
          description: row.description,
          url: row.url,
          sourceUpdatedAt: row.sourceUpdatedAt,
          deleted: row.deleted,
          hasEmbedding: row.embedding.length === EMBEDDING_DIMENSIONS
        }
      ])
    )

    if (options.dryRun) {
      const fresh = courses.filter((course) => !storedById.has(course.externalId)).length
      logger.info(
        {
          provider: source.provider,
          new: fresh,
          sample: courses.slice(0, 3).map(({ title, url }) => ({ title, url }))
        },
        'Course catalog read (dry run)'
      )
      return 'ok'
    }

    let status: IngestCoursesResult['status'] = 'ok'
    let consecutiveFailures = 0
    for (const course of courses) {
      if (consecutiveFailures >= MAX_CONSECUTIVE_EMBED_FAILURES) {
        logger.error({ provider: source.provider }, 'Too many failures in a row, stopping this catalog')
        status = 'partial'
        break
      }
      const previous = storedById.get(course.externalId)
      const wordingChanged = !previous || previous.title !== course.title || previous.description !== course.description
      const needsEmbedding = wordingChanged || !previous.hasEmbedding
      const changed =
        wordingChanged ||
        !previous.hasEmbedding ||
        previous.deleted ||
        previous.url !== course.url ||
        previous.sourceUpdatedAt !== course.sourceUpdatedAt
      if (!changed) {
        stats.unchanged++
        continue
      }
      try {
        const embedding = needsEmbedding ? (await withRetry(() => embed({ text: courseEmbeddingText(course) }))).embedding : undefined
        if (embedding) stats.embedded++
        const fields = {
          title: course.title,
          description: course.description,
          url: course.url,
          thumbnail: course.thumbnail,
          sourceUpdatedAt: course.sourceUpdatedAt,
          deleted: false
        }
        await prisma.course.upsert({
          where: { provider_externalId: { provider: course.provider, externalId: course.externalId } },
          update: embedding ? { ...fields, embedding } : fields,
          create: { provider: course.provider, externalId: course.externalId, ...fields, embedding: embedding ?? [] }
        })
        if (previous) stats.updated++
        else stats.created++
        consecutiveFailures = 0
      } catch (error) {
        stats.failed++
        consecutiveFailures++
        logger.warn({ error, course: course.externalId }, 'Course failed, skipping it')
      }
    }

    // Removal only trusts a catalog that looks whole and a run that got through it.
    if (status !== 'ok') return status
    if (courses.length < COURSE_STALE_MIN_CATALOG_SIZE) {
      logger.error(
        { provider: source.provider, fetched: courses.length },
        'Catalog is suspiciously small, skipping removal'
      )
      return 'partial'
    }
    const listed = new Set(courses.map((course) => course.externalId))
    const gone = stored.filter((row) => !row.deleted && !listed.has(row.externalId)).map((row) => row.externalId)
    if (gone.length > 0) {
      const removed = await prisma.course.updateMany({
        where: { provider: source.provider, externalId: { in: gone }, deleted: false },
        data: { deleted: true }
      })
      stats.removed += removed.count
    }
    return status
  }
}
