import { randomUUID } from 'node:crypto'
import type { Redis } from 'ioredis'
import type { Logger } from 'pino'
import type { Prisma, PrismaClient } from '@prisma/client'
import type { EmbedRequest, EmbedResponse } from '@angkop/shared'
import { detectExperienceLevel } from '../../lib/experience-detection'
import { detectSkillsFromTaxonomy } from '../../lib/skill-detection'
import {
  ARBEITNOW_MAX_AGE_DAYS,
  ATS_STALE_MIN_FEED_SIZE,
  DAILY_NEW_JOBS_INTERNATIONAL,
  DAILY_NEW_JOBS_PER_SOURCE,
  HEADCOUNTLABS_ID_PREFIX,
  HEADCOUNTLABS_LAST_CHECKED_KEY,
  HEADCOUNTLABS_STALE_CHECKS_PER_RUN,
  INGEST_LOCK_KEY,
  INGEST_LOCK_TTL_SECONDS,
  MAX_CONSECUTIVE_FAILURES,
  STALE_MIN_FEED_SIZE
} from './constants'
import { joinSections } from './description-sections'
import { detectEmploymentType, detectWorkSetup, parseSalary } from './listing-facts'
import { detectLanguage } from './posting-language'
import { fetchArbeitnow } from './sources/arbeitnow'
import { fetchAshby } from './sources/ashby'
import { filterToCoveredIds } from './sources/ats'
import { fetchBambooHr } from './sources/bamboohr'
import { fetchGreenhouse } from './sources/greenhouse'
import { checkHeadcountLabsJobs, fetchHeadcountLabs } from './sources/headcountlabs'
import { fetchLever } from './sources/lever'
import { fetchManatal } from './sources/manatal'
import { fetchPinpoint } from './sources/pinpoint'
import { fetchRecruitee } from './sources/recruitee'
import { fetchRemoteOk } from './sources/remoteok'
import { fetchRippling } from './sources/rippling'
import { fetchTeamtailor } from './sources/teamtailor'
import { fetchWorkable } from './sources/workable'
import type { NormalizedListing, SourceFetchResult } from './types'

const MAX_REQUIRED_SKILLS = 8

export type SourceScope = 'ph' | 'international'

type Source = {
  name: string
  sourceName: string
  scope: SourceScope
  fetch: () => Promise<SourceFetchResult>
  // Set for a source whose feed can't be read in full: its jobs are removed by age instead of by
  // disappearing from the feed, and postings older than this are never ingested.
  maxAgeDays?: number
}

// PH sources are Philippine-only: Headcount Labs is queried for PH postings, and the company
// ATS boards keep only their Philippine roles (see sources/ats.ts). Each gets its own nightly
// cap. The international sources share one smaller cap (DAILY_NEW_JOBS_INTERNATIONAL).
const SOURCES: Source[] = [
  { name: 'headcountlabs', sourceName: 'Headcount Labs', scope: 'ph', fetch: fetchHeadcountLabs },
  { name: 'greenhouse', sourceName: 'Greenhouse', scope: 'ph', fetch: fetchGreenhouse },
  { name: 'lever', sourceName: 'Lever', scope: 'ph', fetch: fetchLever },
  { name: 'ashby', sourceName: 'Ashby', scope: 'ph', fetch: fetchAshby },
  { name: 'workable', sourceName: 'Workable', scope: 'ph', fetch: fetchWorkable },
  { name: 'manatal', sourceName: 'Manatal', scope: 'ph', fetch: fetchManatal },
  { name: 'recruitee', sourceName: 'Recruitee', scope: 'ph', fetch: fetchRecruitee },
  { name: 'teamtailor', sourceName: 'Teamtailor', scope: 'ph', fetch: fetchTeamtailor },
  { name: 'pinpoint', sourceName: 'Pinpoint', scope: 'ph', fetch: fetchPinpoint },
  { name: 'bamboohr', sourceName: 'BambooHR', scope: 'ph', fetch: fetchBambooHr },
  { name: 'rippling', sourceName: 'Rippling', scope: 'ph', fetch: fetchRippling },
  { name: 'remoteok', sourceName: 'RemoteOK', scope: 'international', fetch: fetchRemoteOk },
  {
    name: 'arbeitnow',
    sourceName: 'Arbeitnow',
    scope: 'international',
    fetch: fetchArbeitnow,
    maxAgeDays: ARBEITNOW_MAX_AGE_DAYS
  }
]

export const SOURCE_NAMES = SOURCES.map((source) => source.name)
export const SOURCE_SCOPES: SourceScope[] = ['ph', 'international']

export type IngestOptions = {
  dryRun: boolean
  // Limits the run to one source (a source's `name`, not its `sourceName`).
  onlySource?: string
  // Ignores the per-source cap and ingests everything fetched, for backfills.
  full?: boolean
  // Limits the run to one group of sources (`--scope=international`).
  onlyScope?: SourceScope
  // Replaces DAILY_NEW_JOBS_PER_SOURCE for this run, for a partial backfill (`--per-source=100`).
  // PH sources only.
  perSourceCap?: number
  // One cap shared by all the PH sources for this run, instead of a cap each (`--ph-total=1800`).
  // Split evenly, smallest feeds first, so what a small source can't fill passes on to bigger ones.
  // Takes precedence over perSourceCap and --full for the PH sources.
  phTotalCap?: number
  // Replaces DAILY_NEW_JOBS_INTERNATIONAL, the international sources' shared cap, for this run
  // (`--international=100`).
  internationalCap?: number
}

export type IngestStats = {
  fetched: number
  created: number
  updated: number
  skipped: number
  failed: number
  staleRemoved: number
}

export type IngestResult = {
  // ok: everything ran. partial: finished, but a source failed or a step was skipped.
  // failed: nothing could run. skipped: another run holds the lock.
  status: 'ok' | 'partial' | 'failed' | 'skipped'
  stats: IngestStats
}

type FetchedSource = { source: Source; result: SourceFetchResult | null }

type IngestDeps = {
  prisma: PrismaClient
  redis: Redis
  logger: Logger
  embed: (request: EmbedRequest) => Promise<EmbedResponse>
  webUrl: string
}

// Tops up a source's own (often sparse) tags with skills mentioned in the free-text
// description, instead of replacing them — the source's own tags are more reliable
// when present. `skillNames` is the live Skill taxonomy, not a hardcoded list.
function withSkillFallback(requiredSkills: string[], fullText: string, skillNames: string[]): string[] {
  if (requiredSkills.length >= MAX_REQUIRED_SKILLS) return requiredSkills
  const existingLower = new Set(requiredSkills.map((skill) => skill.toLowerCase()))
  const detected = detectSkillsFromTaxonomy(fullText, skillNames).filter(
    (skill) => !existingLower.has(skill.toLowerCase())
  )
  return [...requiredSkills, ...detected].slice(0, MAX_REQUIRED_SKILLS)
}

const DAY_MS = 24 * 60 * 60 * 1000

// Splits a shared cap evenly across sources, the first ones taking the remainder.
function splitCap(cap: number, parts: number): number[] {
  if (cap === Infinity) return Array.from({ length: parts }, () => Infinity)
  return Array.from({ length: parts }, (_, index) => Math.floor(cap / parts) + (index < cap % parts ? 1 : 0))
}

// Refreshes the job list nightly: removes listings that are no longer on their source, then
// brings in up to DAILY_NEW_JOBS_PER_SOURCE new ones from each PH source and
// DAILY_NEW_JOBS_INTERNATIONAL across the international sources.
export class IngestJobsService {
  constructor(private readonly deps: IngestDeps) {}

  async execute(options: IngestOptions): Promise<IngestResult> {
    const { logger, redis } = this.deps
    const startedAt = new Date()
    const stats: IngestStats = { fetched: 0, created: 0, updated: 0, skipped: 0, failed: 0, staleRemoved: 0 }
    logger.info({ startedAt: startedAt.toISOString(), ...options }, 'Job ingest started')

    const lockToken = randomUUID()
    const locked = await redis.set(INGEST_LOCK_KEY, lockToken, 'EX', INGEST_LOCK_TTL_SECONDS, 'NX')
    if (locked !== 'OK') {
      logger.warn('Job ingest skipped: a previous run is still going')
      return { status: 'skipped', stats }
    }

    let status: IngestResult['status'] = 'ok'
    try {
      status = await this.run(options, stats)
    } catch (error) {
      logger.error({ error }, 'Job ingest failed')
      status = 'failed'
    } finally {
      await this.releaseLock(lockToken)
      const finishedAt = new Date()
      const summary = {
        status,
        startedAt: startedAt.toISOString(),
        finishedAt: finishedAt.toISOString(),
        durationMs: finishedAt.getTime() - startedAt.getTime(),
        dryRun: options.dryRun,
        ...stats
      }
      if (status === 'ok') logger.info(summary, 'Job ingest finished')
      else logger.error(summary, 'Job ingest finished with problems')
    }
    return { status, stats }
  }

  // Deletes the lock only if it is still ours, so a run that outlived its TTL can't release
  // the lock a newer run has since taken.
  private async releaseLock(token: string): Promise<void> {
    await this.deps.redis.eval(
      "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) end return 0",
      1,
      INGEST_LOCK_KEY,
      token
    )
  }

  private async run(options: IngestOptions, stats: IngestStats): Promise<IngestResult['status']> {
    const { logger } = this.deps
    let status: IngestResult['status'] = 'ok'

    const sources = SOURCES.filter(
      (source) =>
        (!options.onlySource || source.name === options.onlySource) &&
        (!options.onlyScope || source.scope === options.onlyScope)
    )
    const fetched = await Promise.all(sources.map((source) => this.fetchSource(source)))
    for (const { source, result } of fetched) {
      if (result === null) status = 'partial'
      else stats.fetched += result.listings.length
      logger.info(
        { source: source.name, fetched: result?.listings.length ?? 0, complete: result?.complete ?? false },
        'Source fetched'
      )
    }
    if (fetched.every(({ result }) => result === null)) {
      logger.error('Every source failed, nothing to ingest')
      return 'failed'
    }

    // Removal first, so the listings we are about to add are never judged against a feed
    // that predates them.
    const stale = await Promise.all(fetched.map((entry) => this.findStaleJobIds(entry, options)))
    if (stale.some((ids) => ids === null)) status = 'partial'
    const staleIds = stale.flatMap((ids) => ids ?? [])
    await this.removeStaleJobs(staleIds, options.dryRun)
    stats.staleRemoved = staleIds.length

    // Loaded once per run, not per listing: the canonical skill names job seekers have
    // actually entered on their profiles, spanning whatever industries are on the platform.
    const skillNames = (
      await this.deps.prisma.skill.findMany({ where: { deleted: false }, select: { name: true } })
    ).map((skill) => skill.name)

    if (options.phTotalCap !== undefined) {
      const ph = fetched
        .filter((entry) => entry.source.scope === 'ph' && entry.result !== null)
        .sort((a, b) => (a.result?.listings.length ?? 0) - (b.result?.listings.length ?? 0))
      let phLeft = options.phTotalCap
      const phShares = splitCap(phLeft, ph.length)
      for (const [index, entry] of ph.entries()) {
        if (entry.result === null) continue
        const later = phShares.slice(index + 1).reduce((sum, share) => sum + share, 0)
        const { status: sourceStatus, written } = await this.ingestSource(
          entry.source,
          entry.result.listings,
          phLeft - later,
          skillNames,
          options,
          stats
        )
        phLeft -= written
        if (sourceStatus === 'partial') status = 'partial'
      }
    }

    const phCap = options.full ? Infinity : (options.perSourceCap ?? DAILY_NEW_JOBS_PER_SOURCE)
    for (const entry of fetched) {
      if (options.phTotalCap !== undefined) break
      if (entry.result === null || entry.source.scope !== 'ph') continue
      const { status: sourceStatus } = await this.ingestSource(
        entry.source,
        entry.result.listings,
        phCap,
        skillNames,
        options,
        stats
      )
      if (sourceStatus === 'partial') status = 'partial'
    }

    // The international share is split evenly between the sources that answered, and whatever
    // one leaves unused (too few new listings) passes on to the next.
    const international = fetched.filter((entry) => entry.source.scope === 'international' && entry.result !== null)
    let internationalLeft = options.full ? Infinity : (options.internationalCap ?? DAILY_NEW_JOBS_INTERNATIONAL)
    const shares = splitCap(internationalLeft, international.length)
    for (const [index, entry] of international.entries()) {
      if (entry.result === null) continue
      // This source's share plus anything earlier ones left unused, keeping later shares back.
      const later = shares.slice(index + 1).reduce((sum, share) => sum + share, 0)
      const cap = internationalLeft - later
      const { status: sourceStatus, written } = await this.ingestSource(
        entry.source,
        entry.result.listings,
        cap,
        skillNames,
        options,
        stats
      )
      internationalLeft -= written
      if (sourceStatus === 'partial') status = 'partial'
    }
    return status
  }

  private async fetchSource(source: Source): Promise<FetchedSource> {
    try {
      return { source, result: await source.fetch() }
    } catch (error) {
      this.deps.logger.error({ error, source: source.name }, 'Source failed, continuing with the others')
      return { source, result: null }
    }
  }

  // Ids of stored jobs that their source no longer lists, or null if that source's feed
  // can't be trusted this run. Jobs a user has saved are never returned — they stay visible
  // so a tracked application doesn't vanish from under the person tracking it.
  private async findStaleJobIds({ source, result }: FetchedSource, options: IngestOptions): Promise<string[] | null> {
    const { prisma, logger } = this.deps
    if (result === null) return null

    let goneIds: string[]
    if (source.maxAgeDays !== undefined) {
      goneIds = await this.findAgedOutIds(source, source.maxAgeDays, result.listings)
    } else if (source.name === 'headcountlabs') {
      const expired = await this.findHeadcountLabsExpiredIds(options.dryRun)
      if (expired === null) return null
      goneIds = expired
    } else {
      if (!result.complete) {
        // Cutting the feed at our own limit is routine, so it skips the stale check without
        // marking the run partial. Only a feed that lost pages to a failure does that.
        if (result.capped) {
          logger.info({ source: source.name }, 'Feed was cut at our own limit, skipping stale check')
          return []
        }
        logger.warn({ source: source.name }, 'Feed was only partly read, skipping stale check')
        return null
      }
      const minFeedSize = result.coveredIdPrefixes ? ATS_STALE_MIN_FEED_SIZE : STALE_MIN_FEED_SIZE
      if (result.listings.length < minFeedSize) {
        logger.error(
          { source: source.name, fetched: result.listings.length },
          'Feed is suspiciously small, skipping stale check'
        )
        return null
      }
      const feedIds = new Set(result.listings.map((listing) => listing.id))
      const stored = await prisma.job.findMany({
        where: { platform: 'angkop', sourceName: source.sourceName, deleted: false },
        select: { id: true }
      })
      const storedIds = stored.map((job) => job.id)
      // A many-board source only vouches for the boards it read; jobs from a board that failed
      // tonight are left alone.
      const judged = result.coveredIdPrefixes ? filterToCoveredIds(storedIds, result.coveredIdPrefixes) : storedIds
      goneIds = judged.filter((id) => !feedIds.has(id))
    }
    if (goneIds.length === 0) return []

    const saved = await prisma.savedJob.findMany({
      where: { jobId: { in: goneIds }, deleted: false },
      select: { jobId: true }
    })
    const keep = new Set(saved.map((entry) => entry.jobId))
    const stale = goneIds.filter((id) => !keep.has(id))
    logger.info(
      { source: source.name, stale: stale.length, keptBecauseSaved: keep.size },
      'Stale jobs found'
    )
    return stale
  }

  // Stored jobs of an age-limited source that are now too old. A job still in tonight's feed is
  // aged by when the source says it was posted; one no longer in it (or past the pages we read)
  // by when we stored it, which is never earlier than its posting date.
  private async findAgedOutIds(source: Source, maxAgeDays: number, listings: NormalizedListing[]): Promise<string[]> {
    const cutoff = Date.now() - maxAgeDays * DAY_MS
    const postedAtById = new Map(listings.map((listing) => [listing.id, listing.postedAt ?? null]))
    const stored = await this.deps.prisma.job.findMany({
      where: { platform: 'angkop', sourceName: source.sourceName, deleted: false },
      select: { id: true, createdAt: true }
    })
    return stored
      .filter((job) => (postedAtById.get(job.id) ?? job.createdAt).getTime() < cutoff)
      .map((job) => job.id)
  }

  // Headcount Labs can't be diffed against a feed (we only read its newest few hundred of
  // tens of thousands), so each stored posting is asked about directly instead. That is one
  // request per posting. A run checks every stored posting up to HEADCOUNTLABS_STALE_CHECKS_PER_RUN;
  // past that, the ones checked longest ago (never-checked first) go first and the rest rotate
  // in on later nights.
  private async findHeadcountLabsExpiredIds(dryRun: boolean): Promise<string[] | null> {
    const { redis, prisma, logger } = this.deps
    const stored = await prisma.job.findMany({
      where: { platform: 'angkop', sourceName: 'Headcount Labs', deleted: false },
      select: { id: true }
    })
    if (stored.length === 0) return []

    const ids = stored.map((job) => job.id)
    const lastChecked = await redis.zmscore(HEADCOUNTLABS_LAST_CHECKED_KEY, ...ids)
    const queue = ids
      .map((id, index) => ({ id, checkedAt: lastChecked[index] === null ? -1 : Number(lastChecked[index]) }))
      .sort((a, b) => a.checkedAt - b.checkedAt)
      .slice(0, HEADCOUNTLABS_STALE_CHECKS_PER_RUN)
      .map((entry) => entry.id)

    const { checked, withdrawn } = await checkHeadcountLabsJobs(queue)
    if (!dryRun && checked.length > 0) {
      const now = Date.now()
      await redis.zadd(HEADCOUNTLABS_LAST_CHECKED_KEY, ...checked.flatMap((id) => [now, id]))
    }
    logger.info({ stored: stored.length, checked: checked.length }, 'Headcount Labs postings checked')
    return withdrawn
  }

  private async removeStaleJobs(jobIds: string[], dryRun: boolean): Promise<void> {
    if (jobIds.length === 0 || dryRun) return
    // Soft delete, same as everywhere else in this schema. The job's sections stay as they
    // are; every read filters on the job's own `deleted` flag.
    await this.deps.prisma.job.updateMany({ where: { id: { in: jobIds }, deleted: false }, data: { deleted: true } })
    // Cached match scores for a removed job are left to expire with their 24h hash. They are
    // never read: the feed only scores jobs that are still live, and scanning every user's
    // cache for them would cost far more than the few stale fields they take up.
  }

  // Writes up to `cap` of a source's listings and reports how many it wrote.
  private async ingestSource(
    source: Source,
    listings: NormalizedListing[],
    cap: number,
    skillNames: string[],
    options: IngestOptions,
    stats: IngestStats
  ): Promise<{ status: IngestResult['status']; written: number }> {
    const { prisma, logger } = this.deps
    if (listings.length === 0) {
      logger.warn({ source: source.name }, 'No listings fetched for this source')
      return { status: 'ok', written: 0 }
    }

    // SAFE: deliberately includes deleted rows. A listing we removed (as stale, or in a wipe)
    // that shows up in its feed again must be revived, not re-created (the (platform,
    // platformJobId) unique key would reject the insert) and not skipped (it would stay hidden).
    const existing = await prisma.job.findMany({
      where: { platform: 'angkop', id: { in: listings.map((listing) => listing.id) } },
      select: { id: true, deleted: true }
    })
    const existingById = new Map(existing.map((job) => [job.id, job.deleted]))

    // Revivals go first and count toward the cap like new listings do, so a source can never
    // bring back more than its nightly share at once (after a wipe, most of its feed would
    // otherwise come back in one run).
    // An age-limited source never brings in (or back) a posting already past its age limit, which
    // the stale check would only remove again.
    const cutoff = source.maxAgeDays === undefined ? null : Date.now() - source.maxAgeDays * DAY_MS
    const isTooOld = (listing: NormalizedListing) =>
      cutoff !== null && listing.postedAt !== undefined && listing.postedAt !== null && listing.postedAt.getTime() < cutoff
    const toRevive = listings.filter((listing) => existingById.get(listing.id) === true && !isTooOld(listing))
    const fresh = listings.filter((listing) => !existingById.has(listing.id) && !isTooOld(listing))
    stats.skipped += listings.length - toRevive.length - fresh.length

    let written = 0
    let revived = 0
    let consecutiveFailures = 0
    let sourceStatus: IngestResult['status'] = 'ok'

    for (const listing of [...toRevive, ...fresh]) {
      if (written >= cap) break
      if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
        logger.error({ source: source.name }, 'Too many failures in a row, stopping this source')
        sourceStatus = 'partial'
        break
      }
      const isRevival = existingById.has(listing.id)
      try {
        if (!options.dryRun) await this.writeListing(listing, skillNames)
        if (isRevival) {
          stats.updated++
          revived++
        } else {
          stats.created++
        }
        written++
        consecutiveFailures = 0
      } catch (error) {
        stats.failed++
        consecutiveFailures++
        logger.warn({ error, listingId: listing.id }, 'Listing failed, skipping it')
      }
    }

    logger.info(
      { source: source.name, written, revived, target: cap, candidates: toRevive.length + fresh.length },
      'Source ingested'
    )
    return { status: sourceStatus, written }
  }

  // Embeds the listing first, then writes the job and its sections in one transaction, so a
  // failed embedding or write never leaves a job without sections or a half-written one.
  private async writeListing(listing: NormalizedListing, skillNames: string[]): Promise<void> {
    const { prisma, embed, webUrl } = this.deps
    const fullText = joinSections(listing.descriptionSections)
    const [{ embedding }, detectedLanguage] = await Promise.all([
      embed({ text: `${listing.title}. ${listing.description}` }),
      detectLanguage(listing.description)
    ])

    // The source's own structured values win; the posting's wording only fills what the
    // source left empty.
    const parsedSalary =
      listing.salaryMin === null && listing.salaryMax === null ? parseSalary(fullText) : null
    const fields = {
      title: listing.title,
      company: listing.company,
      description: listing.description,
      detectedLanguage,
      requiredSkills: withSkillFallback(listing.requiredSkills, fullText, skillNames),
      experienceLevel: detectExperienceLevel(fullText, listing.title),
      url: `${webUrl}/listings/${listing.id}`,
      sourceName: listing.sourceName,
      sourceUrl: listing.sourceUrl,
      location: listing.location,
      salaryMin: parsedSalary ? parsedSalary.min : listing.salaryMin,
      salaryMax: parsedSalary ? parsedSalary.max : listing.salaryMax,
      salaryCurrency: parsedSalary ? parsedSalary.currency : listing.salaryCurrency,
      salaryPeriod: parsedSalary ? parsedSalary.period : listing.salaryPeriod,
      workSetup: listing.workSetup ?? detectWorkSetup(listing.title, fullText),
      employmentType: listing.employmentType ?? detectEmploymentType(listing.title, fullText),
      embedding,
      deleted: false
    }

    // Each section is upserted by its position, so re-ingesting a listing updates existing
    // rows in place instead of duplicating them; trailing sections the source no longer has
    // are soft-deleted. Sent as one batch instead of one query per section, which also keeps
    // within Supabase's pooler connection cap.
    const operations: Prisma.PrismaPromise<unknown>[] = [
      prisma.job.upsert({
        where: { platform_platformJobId: { platform: 'angkop', platformJobId: listing.id } },
        update: fields,
        create: { id: listing.id, platformJobId: listing.id, platform: 'angkop', ...fields }
      }),
      ...listing.descriptionSections.map((section, order) =>
        prisma.jobDescriptionSection.upsert({
          where: { jobId_order: { jobId: listing.id, order } },
          update: { heading: section.heading, items: section.items, deleted: false },
          create: { jobId: listing.id, order, heading: section.heading, items: section.items }
        })
      ),
      prisma.jobDescriptionSection.updateMany({
        where: { jobId: listing.id, order: { gte: listing.descriptionSections.length }, deleted: false },
        data: { deleted: true }
      })
    ]
    await prisma.$transaction(operations)
  }
}
