import { randomUUID } from 'node:crypto'
import type { Redis } from 'ioredis'
import type { Logger } from 'pino'
import type { PrismaClient } from '@prisma/client'
import type { EmbedRequest, EmbedResponse } from '@angkop/shared'
import { EMBEDDING_DIMENSIONS } from '@angkop/shared'
import { sleep } from '../ingest/http'
import { withRetry } from '../ingest/retry'
import {
  COURSES_LOCK_KEY,
  COURSES_LOCK_TTL_SECONDS,
  COURSES_NEXT_PAGE_KEY_PREFIX,
  COURSES_PASS_STARTED_KEY_PREFIX,
  LAST_SEEN_BATCH_SIZE,
  MAX_CONSECUTIVE_FAILURES,
  MAX_REMOVED_SHARE_PER_PASS
} from './constants'
import type { CatalogCourse, CourseSource, FullCatalogSource, PagedCatalogSource } from './types'

export type IngestCoursesDeps = {
  prisma: PrismaClient
  redis: Redis
  logger: Logger
  embed: (request: EmbedRequest) => Promise<EmbedResponse>
  sources: CourseSource[]
}

export type IngestCoursesOptions = {
  dryRun: boolean
  // Read every page of the paged catalogs in this run instead of a few per night.
  full?: boolean
  // Limits the run to one catalog (its provider name).
  onlyProvider?: string
  // The most courses to take from a catalog in this run, by provider name. A whole catalog takes
  // its share spread evenly across its list (so every topic is represented, not just the first
  // ones); a paged catalog stops reading once it has this many.
  caps?: Record<string, number>
}

// `count` items spread evenly across the list, keeping their order.
export function pickEvenly<T>(items: T[], count: number): T[] {
  if (count >= items.length) return items
  if (count <= 0) return []
  const picked: T[] = []
  for (let index = 0; index < count; index++) picked.push(items[Math.floor((index * items.length) / count)])
  return picked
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

type SourceStatus = 'ok' | 'partial' | 'failed'

// Text a course is embedded from, and compared against a skill name.
export function courseEmbeddingText(course: Pick<CatalogCourse, 'title' | 'description'>): string {
  return course.description ? `${course.title}. ${course.description}` : course.title
}

function slug(provider: string): string {
  return provider.toLowerCase().replace(/[^a-z0-9]+/g, '-')
}

// Syncs public course catalogs into Course. New or changed courses are embedded; ones a catalog no
// longer lists are soft-deleted. A catalog that fails to load leaves its stored courses as they are.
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
      const sources = this.deps.sources.filter(
        (source) => !options.onlyProvider || source.provider === options.onlyProvider
      )
      const results = await Promise.all(
        sources.map((source) =>
          source.kind === 'full'
            ? this.ingestFullCatalog(source, options, stats)
            : this.ingestPagedCatalog(source, options, stats)
        )
      )
      if (results.length > 0 && results.every((result) => result === 'failed')) status = 'failed'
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
      const summary = { status, durationMs: finishedAt.getTime() - startedAt.getTime(), ...options, ...stats }
      if (status === 'ok') logger.info(summary, 'Course ingest finished')
      else logger.error(summary, 'Course ingest finished with problems')
    }
    return { status, stats }
  }

  private async ingestFullCatalog(
    source: FullCatalogSource,
    options: IngestCoursesOptions,
    stats: IngestCoursesStats
  ): Promise<SourceStatus> {
    const { prisma, logger } = this.deps
    let courses: CatalogCourse[]
    try {
      courses = await source.fetch()
    } catch (error) {
      logger.error({ error, provider: source.provider }, 'Course catalog failed, keeping stored courses')
      return 'failed'
    }
    logger.info({ provider: source.provider, fetched: courses.length }, 'Course catalog fetched')

    // Removal below still judges against the whole catalog, so a cap never removes anything.
    const cap = options.caps?.[source.provider]
    const toWrite = cap === undefined ? courses : pickEvenly(courses, cap)
    const status = await this.writeCourses(source.provider, toWrite, options.dryRun, stats)
    if (status !== 'ok' || options.dryRun) return status

    // Removal only trusts a catalog that looks whole and a run that got through all of it.
    if (courses.length < source.minCatalogSize) {
      logger.error({ provider: source.provider, fetched: courses.length }, 'Catalog is suspiciously small, skipping removal')
      return 'partial'
    }
    const listed = new Set(courses.map((course) => course.externalId))
    const live = await prisma.course.findMany({
      where: { provider: source.provider, deleted: false },
      select: { externalId: true }
    })
    const gone = live.filter((row) => !listed.has(row.externalId)).map((row) => row.externalId)
    if (gone.length > 0) {
      const removed = await prisma.course.updateMany({
        where: { provider: source.provider, externalId: { in: gone }, deleted: false },
        data: { deleted: true }
      })
      stats.removed += removed.count
    }
    return 'ok'
  }

  private async ingestPagedCatalog(
    source: PagedCatalogSource,
    options: IngestCoursesOptions,
    stats: IngestCoursesStats
  ): Promise<SourceStatus> {
    const { prisma, redis, logger } = this.deps
    const nextPageKey = `${COURSES_NEXT_PAGE_KEY_PREFIX}${slug(source.provider)}`
    const passStartedKey = `${COURSES_PASS_STARTED_KEY_PREFIX}${slug(source.provider)}`

    const storedPage = options.full ? null : await redis.get(nextPageKey)
    const startPage = Math.max(1, Number.parseInt(storedPage ?? '1', 10) || 1)
    let passStartedAt: Date | null
    if (startPage === 1) {
      passStartedAt = new Date()
      if (!options.dryRun) await redis.set(passStartedKey, passStartedAt.toISOString())
    } else {
      const stored = await redis.get(passStartedKey)
      passStartedAt = stored ? new Date(stored) : null
    }

    // A dry run reads one page to show what would be written.
    const budget = options.dryRun ? 1 : options.full ? Infinity : source.pagesPerRun
    let remaining = options.caps?.[source.provider] ?? Infinity
    let page = startPage
    let passComplete = false
    let status: SourceStatus = 'ok'
    while (page - startPage < budget && remaining > 0) {
      if (page > startPage) await sleep(source.pageGapMs)
      let result: { courses: CatalogCourse[]; totalPages: number }
      try {
        result = await withRetry(() => source.fetchPage(page))
      } catch (error) {
        // Stop here and resume from this same page next run, so no page is ever skipped.
        logger.error({ error, provider: source.provider, page }, 'Catalog page failed, stopping this catalog')
        status = page === startPage ? 'failed' : 'partial'
        break
      }
      const pageCourses = result.courses.slice(0, remaining)
      remaining -= pageCourses.length
      const pageStatus = await this.writeCourses(source.provider, pageCourses, options.dryRun, stats)
      if (pageStatus !== 'ok') {
        status = 'partial'
        break
      }
      // The cap cut this page short, so the next run reads it again instead of skipping the rest.
      if (pageCourses.length < result.courses.length) break
      page++
      if (page > result.totalPages) {
        passComplete = true
        break
      }
    }
    logger.info({ provider: source.provider, startPage, nextPage: passComplete ? 1 : page, passComplete }, 'Catalog pages read')
    if (options.dryRun) return status

    if (passComplete) {
      if (passStartedAt && status === 'ok') {
        const unseen = { provider: source.provider, deleted: false, lastSeenAt: { lt: passStartedAt } }
        const [unseenCount, liveCount] = await Promise.all([
          prisma.course.count({ where: unseen }),
          prisma.course.count({ where: { provider: source.provider, deleted: false } })
        ])
        if (unseenCount > liveCount * MAX_REMOVED_SHARE_PER_PASS) {
          logger.error(
            { provider: source.provider, unseen: unseenCount, live: liveCount },
            'Too many courses missing from this pass, skipping removal'
          )
          status = 'partial'
        } else {
          const removed = await prisma.course.updateMany({ where: unseen, data: { deleted: true } })
          stats.removed += removed.count
        }
      }
      await redis.set(nextPageKey, '1')
    } else {
      await redis.set(nextPageKey, String(page))
    }
    return status
  }

  // Writes one batch of a catalog: embeds and upserts new or changed courses, and marks unchanged
  // ones as seen.
  private async writeCourses(
    provider: string,
    fetched: CatalogCourse[],
    dryRun: boolean,
    stats: IngestCoursesStats
  ): Promise<SourceStatus> {
    const { prisma, embed, logger } = this.deps
    const byId = new Map<string, CatalogCourse>()
    for (const course of fetched) if (!byId.has(course.externalId)) byId.set(course.externalId, course)
    const courses = [...byId.values()]
    stats.fetched += courses.length

    // SAFE: deliberately includes deleted rows, so a course that reappears in its catalog is
    // revived in place instead of hitting the (provider, externalId) unique key.
    const stored = await prisma.course.findMany({
      where: { provider, externalId: { in: courses.map((course) => course.externalId) } },
      select: {
        externalId: true,
        title: true,
        description: true,
        url: true,
        thumbnail: true,
        sourceUpdatedAt: true,
        deleted: true,
        embedding: true
      }
    })
    const storedById = new Map(stored.map((row) => [row.externalId, row]))

    if (dryRun) {
      const fresh = courses.filter((course) => !storedById.has(course.externalId)).length
      logger.info(
        { provider, read: courses.length, new: fresh, sample: courses.slice(0, 3).map(({ title, url }) => ({ title, url })) },
        'Courses read (dry run)'
      )
      return 'ok'
    }

    const now = new Date()
    const unchanged: string[] = []
    let consecutiveFailures = 0
    for (const course of courses) {
      if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
        logger.error({ provider }, 'Too many failures in a row, stopping this catalog')
        return 'partial'
      }
      const previous = storedById.get(course.externalId)
      const hasEmbedding = previous?.embedding.length === EMBEDDING_DIMENSIONS
      const wordingChanged =
        !previous || previous.title !== course.title || previous.description !== course.description
      const needsEmbedding = wordingChanged || !hasEmbedding
      const changed =
        needsEmbedding ||
        previous.deleted ||
        previous.url !== course.url ||
        previous.thumbnail !== course.thumbnail ||
        previous.sourceUpdatedAt !== course.sourceUpdatedAt
      if (!changed) {
        unchanged.push(course.externalId)
        continue
      }
      try {
        const embedding = needsEmbedding
          ? (await withRetry(() => embed({ text: courseEmbeddingText(course) }))).embedding
          : undefined
        if (embedding) stats.embedded++
        const fields = {
          title: course.title,
          description: course.description,
          url: course.url,
          thumbnail: course.thumbnail,
          sourceUpdatedAt: course.sourceUpdatedAt,
          lastSeenAt: now,
          deleted: false
        }
        await prisma.course.upsert({
          where: { provider_externalId: { provider, externalId: course.externalId } },
          update: embedding ? { ...fields, embedding } : fields,
          create: { provider, externalId: course.externalId, ...fields, embedding: embedding ?? [] }
        })
        if (previous) stats.updated++
        else stats.created++
        consecutiveFailures = 0
      } catch (error) {
        stats.failed++
        consecutiveFailures++
        logger.warn({ error, provider, course: course.externalId }, 'Course failed, skipping it')
      }
    }

    stats.unchanged += unchanged.length
    for (let start = 0; start < unchanged.length; start += LAST_SEEN_BATCH_SIZE) {
      await prisma.course.updateMany({
        where: { provider, externalId: { in: unchanged.slice(start, start + LAST_SEEN_BATCH_SIZE) } },
        data: { lastSeenAt: now }
      })
    }
    return 'ok'
  }
}
