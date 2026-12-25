import { randomUUID } from 'node:crypto'
import type { Redis } from 'ioredis'
import type { Logger } from 'pino'
import { Prisma, type PrismaClient } from '@prisma/client'
import type { EmbedRequest, EmbedResponse } from '@angkop/shared'
import { EMBEDDING_DIMENSIONS } from '@angkop/shared'
import { sleep } from '../ingest/http'
import { withRetry } from '../ingest/retry'
import {
  ESCO_MAX_PAGES,
  ESCO_NEXT_PAGE_KEY,
  ESCO_OCCUPATIONS_PER_RUN,
  ESCO_PAGE_SIZE,
  ESCO_PASS_STARTED_KEY,
  ESCO_REQUEST_GAP_MS,
  MAX_CONSECUTIVE_EMBED_FAILURES,
  SKILLS_LOCK_KEY,
  SKILLS_LOCK_TTL_SECONDS
} from './constants'
import type { EscoOccupation, EscoPage, EscoSkill } from './esco'

export type IngestSkillsDeps = {
  prisma: PrismaClient
  redis: Redis
  logger: Logger
  embed: (request: EmbedRequest) => Promise<EmbedResponse>
  fetchPage: (page: number) => Promise<EscoPage>
}

export type IngestSkillsOptions = {
  dryRun: boolean
  // Walk every ESCO page in this run instead of stopping at ESCO_OCCUPATIONS_PER_RUN.
  full?: boolean
}

export type IngestSkillsStats = {
  pages: number
  occupationsSeen: number
  occupationsCreated: number
  occupationsUpdated: number
  occupationsEmbedded: number
  occupationsRemoved: number
  skillsAdded: number
  failed: number
}

export type IngestSkillsResult = {
  status: 'ok' | 'partial' | 'failed' | 'skipped'
  stats: IngestSkillsStats
}

type StoredOccupation = { title: string; description: string; hasEmbedding: boolean }

// Syncs ESCO's occupations and the skills they list into Occupation and Skill. Resumes where the
// last run stopped, a few hundred occupations per night, and when a full pass of ESCO completes,
// soft-deletes occupations ESCO no longer lists.
export class IngestSkillsService {
  constructor(private readonly deps: IngestSkillsDeps) {}

  async execute(options: IngestSkillsOptions): Promise<IngestSkillsResult> {
    const { logger, redis } = this.deps
    const startedAt = new Date()
    const stats: IngestSkillsStats = {
      pages: 0,
      occupationsSeen: 0,
      occupationsCreated: 0,
      occupationsUpdated: 0,
      occupationsEmbedded: 0,
      occupationsRemoved: 0,
      skillsAdded: 0,
      failed: 0
    }
    logger.info({ startedAt: startedAt.toISOString(), ...options }, 'Skills ingest started')

    const lockToken = randomUUID()
    const locked = await redis.set(SKILLS_LOCK_KEY, lockToken, 'EX', SKILLS_LOCK_TTL_SECONDS, 'NX')
    if (locked !== 'OK') {
      logger.warn('Skills ingest skipped: a previous run is still going')
      return { status: 'skipped', stats }
    }

    let status: IngestSkillsResult['status'] = 'ok'
    try {
      status = await this.run(options, stats, startedAt)
    } catch (error) {
      logger.error({ error }, 'Skills ingest failed')
      status = 'failed'
    } finally {
      await redis.eval(
        "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) end return 0",
        1,
        SKILLS_LOCK_KEY,
        lockToken
      )
      const finishedAt = new Date()
      const summary = {
        status,
        durationMs: finishedAt.getTime() - startedAt.getTime(),
        dryRun: options.dryRun,
        ...stats
      }
      if (status === 'ok') logger.info(summary, 'Skills ingest finished')
      else logger.error(summary, 'Skills ingest finished with problems')
    }
    return { status, stats }
  }

  private async run(
    options: IngestSkillsOptions,
    stats: IngestSkillsStats,
    startedAt: Date
  ): Promise<IngestSkillsResult['status']> {
    const { redis, logger, fetchPage } = this.deps
    const storedPage = options.full ? null : await redis.get(ESCO_NEXT_PAGE_KEY)
    const startPage = storedPage === null ? 0 : Math.max(0, Number.parseInt(storedPage, 10) || 0)

    // A pass starting from the first page records when it began; occupations not seen since then
    // are the ones ESCO dropped.
    let passStartedAt: Date | null = null
    if (startPage === 0) {
      passStartedAt = startedAt
      if (!options.dryRun) await redis.set(ESCO_PASS_STARTED_KEY, startedAt.toISOString())
    } else {
      const stored = await redis.get(ESCO_PASS_STARTED_KEY)
      passStartedAt = stored ? new Date(stored) : null
    }

    // A dry run only reads one page to show what would be written; each page takes ESCO ~13s.
    const pageBudget = options.dryRun
      ? 1
      : options.full
        ? ESCO_MAX_PAGES
        : Math.ceil(ESCO_OCCUPATIONS_PER_RUN / ESCO_PAGE_SIZE)
    let page = startPage
    let passComplete = false
    let status: IngestSkillsResult['status'] = 'ok'
    let consecutiveFailures = 0

    while (page - startPage < pageBudget && page < ESCO_MAX_PAGES) {
      if (page > startPage) await sleep(ESCO_REQUEST_GAP_MS)
      let result: EscoPage
      try {
        result = await fetchPage(page)
      } catch (error) {
        // Stop here and resume from this page next run, rather than skipping it.
        logger.error({ error, page }, 'ESCO page failed, stopping this run')
        status = page === startPage ? 'failed' : 'partial'
        break
      }
      stats.pages++
      stats.occupationsSeen += result.occupations.length

      if (!options.dryRun) {
        const outcome = await this.writePage(result.occupations, stats)
        consecutiveFailures = outcome.embedFailures > 0 ? consecutiveFailures + outcome.embedFailures : 0
        if (consecutiveFailures >= MAX_CONSECUTIVE_EMBED_FAILURES) {
          logger.error({ page }, 'Too many embedding failures in a row, stopping this run')
          status = 'partial'
          break
        }
      } else if (page === startPage && result.occupations[0]) {
        const sample = result.occupations[0]
        logger.info(
          {
            title: sample.title,
            essentialSkills: sample.essentialSkills.slice(0, 8).map((skill) => skill.name)
          },
          'Sample occupation (dry run)'
        )
      }

      page++
      if (result.occupations.length === 0 || page * ESCO_PAGE_SIZE >= result.total) {
        passComplete = true
        break
      }
    }

    logger.info({ startPage, nextPage: passComplete ? 0 : page, passComplete }, 'ESCO pages walked')
    if (options.dryRun) return status

    if (passComplete) {
      // Only a pass that began on page 0 and saw every page can say what ESCO dropped.
      if (passStartedAt && status === 'ok') {
        const removed = await this.deps.prisma.occupation.updateMany({
          where: { deleted: false, lastSeenAt: { lt: passStartedAt } },
          data: { deleted: true }
        })
        stats.occupationsRemoved = removed.count
      }
      await redis.set(ESCO_NEXT_PAGE_KEY, '0')
    } else {
      await redis.set(ESCO_NEXT_PAGE_KEY, String(page))
    }
    return status
  }

  // Writes one page: its skills first (one statement), then each occupation, embedding the ones
  // that are new or whose wording changed.
  private async writePage(occupations: EscoOccupation[], stats: IngestSkillsStats): Promise<{ embedFailures: number }> {
    const { prisma, embed, logger } = this.deps
    stats.skillsAdded += await this.upsertSkills(
      occupations.flatMap((occupation) => [...occupation.essentialSkills, ...occupation.optionalSkills])
    )

    // SAFE: deliberately includes deleted rows, so an occupation ESCO lists again is revived in
    // place instead of hitting the escoUri unique key.
    const stored = await prisma.occupation.findMany({
      where: { escoUri: { in: occupations.map((occupation) => occupation.uri) } },
      select: { escoUri: true, title: true, description: true, embedding: true }
    })
    const storedByUri = new Map<string, StoredOccupation>(
      stored.map((row) => [
        row.escoUri,
        {
          title: row.title,
          description: row.description,
          hasEmbedding: row.embedding.length === EMBEDDING_DIMENSIONS
        }
      ])
    )

    let embedFailures = 0
    const now = new Date()
    for (const occupation of occupations) {
      const previous = storedByUri.get(occupation.uri)
      const needsEmbedding =
        !previous ||
        !previous.hasEmbedding ||
        previous.title !== occupation.title ||
        previous.description !== occupation.description
      try {
        let embedding: number[] | undefined
        if (needsEmbedding) {
          embedding = (await withRetry(() => embed({ text: `${occupation.title}. ${occupation.description}` }))).embedding
          stats.occupationsEmbedded++
        }
        const fields = {
          title: occupation.title,
          description: occupation.description,
          essentialSkills: uniqueNames(occupation.essentialSkills),
          optionalSkills: uniqueNames(occupation.optionalSkills),
          lastSeenAt: now,
          deleted: false
        }
        await prisma.occupation.upsert({
          where: { escoUri: occupation.uri },
          update: embedding ? { ...fields, embedding } : fields,
          create: { escoUri: occupation.uri, ...fields, embedding: embedding ?? [] }
        })
        if (previous) stats.occupationsUpdated++
        else stats.occupationsCreated++
      } catch (error) {
        stats.failed++
        embedFailures++
        logger.warn({ error, occupation: occupation.uri }, 'Occupation failed, skipping it')
      }
    }
    return { embedFailures }
  }

  // Adds ESCO skills to the Skill table, returning how many rows were new. A skill whose name a
  // user already entered keeps that row and gains the ESCO uri; one whose uri is already stored
  // is left as it is.
  private async upsertSkills(skills: EscoSkill[]): Promise<number> {
    const { prisma } = this.deps
    if (skills.length === 0) return 0

    const byUri = new Map<string, EscoSkill>()
    for (const skill of skills) if (!byUri.has(skill.uri)) byUri.set(skill.uri, skill)

    // SAFE: deliberately includes deleted rows, so a uri already held by any row is never
    // inserted again (it would break the escoUri unique key).
    const known = await prisma.skill.findMany({
      where: { escoUri: { in: [...byUri.keys()] } },
      select: { escoUri: true }
    })
    const knownUris = new Set(known.map((row) => row.escoUri))

    // Two ESCO skills can clean to the same name ("Java (computer programming)" and another
    // "Java (...)"); the first one keeps the name.
    const byName = new Map<string, EscoSkill>()
    for (const skill of byUri.values()) {
      if (knownUris.has(skill.uri) || byName.has(skill.name)) continue
      byName.set(skill.name, skill)
    }
    if (byName.size === 0) return 0

    const values = [...byName.values()].map((skill) => Prisma.sql`(${skill.name}, ${skill.uri}, now())`)
    // "updatedAt" is set explicitly: @updatedAt is a Prisma Client convenience, not a database
    // default, so a raw INSERT has to fill it. `xmax = 0` is true only for rows this statement
    // inserted, which is how new rows are told apart from existing names that gained a uri.
    const rows = await prisma.$queryRaw<{ inserted: boolean }[]>`
      INSERT INTO "Skill" (name, "escoUri", "updatedAt")
      VALUES ${Prisma.join(values)}
      ON CONFLICT (name) DO UPDATE SET
        "escoUri" = COALESCE("Skill"."escoUri", EXCLUDED."escoUri"),
        "updatedAt" = now()
      RETURNING (xmax = 0) AS inserted
    `
    return rows.filter((row) => row.inserted).length
  }
}

function uniqueNames(skills: EscoSkill[]): string[] {
  return [...new Set(skills.map((skill) => skill.name))]
}
