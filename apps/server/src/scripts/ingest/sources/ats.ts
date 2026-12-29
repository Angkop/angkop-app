import type { EmploymentType, WorkSetup } from '@prisma/client'
import { logger } from '../../../lib/logger'
import {
  ATS_MAX_PAGES_PER_BOARD,
  EMPLOYMENT_TYPE_MAP,
  ATS_REJECTED_LOCATION_SAMPLE,
  ATS_REQUEST_INTERVAL_MS,
  USER_AGENT
} from '../constants'
import { buildDescriptionSections, flattenSections } from '../description-sections'
import { fetchWithTimeout, sleep } from '../http'
import { isPhilippineLocation } from '../ph-location'
import type { NormalizedListing, SourceFetchResult } from '../types'

// One employer's careers board on an ATS (see ats-companies.ts).
export type AtsCompany = {
  name: string
  slug: string
}

// One job from a board, already pulled out of that ATS's response shape.
export type AtsPosting = {
  jobId: string
  title: string
  // The employer's own posting page; the Apply link on our listing page.
  url: string
  // Every location string the ATS gives for the job. The job is kept if any of them is in the
  // Philippines.
  locations: string[]
  // Empty when the board's list leaves descriptions out; see AtsSourceConfig.detail.
  descriptionHtml: string
  workSetup: WorkSetup | null
  employmentType: EmploymentType | null
}

// One page of a board. Most boards return everything on one page (`hasMore: false`).
export type AtsPage = {
  postings: AtsPosting[]
  hasMore: boolean
}

export type AtsSourceConfig = {
  // Our short name for the ATS, used in listing ids ('greenhouse', 'lever', ...).
  ats: string
  // Stored as Job.sourceName.
  sourceName: string
  companies: AtsCompany[]
  // `page` counts from 0.
  pageUrl: (slug: string, page: number) => string
  // 'text' for feeds that aren't JSON (Teamtailor's RSS). Defaults to 'json'.
  responseType?: 'json' | 'text'
  // Returns null when the body is not the shape this ATS normally sends. That board then counts
  // as failed, never as an empty one, so a changed API can't make its jobs look withdrawn.
  // `slug` is the board being read, for feeds whose job URLs have to be built from it.
  parsePage: (body: unknown, slug: string) => AtsPage | null
  // For boards whose list has no descriptions (BambooHR, Rippling): one extra request per
  // Philippine job, returning that job's description HTML.
  detail?: {
    url: (slug: string, jobId: string) => string
    // Null when the body is not the shape this ATS normally sends, like parsePage.
    parse: (body: unknown) => string | null
  }
}

// Slugs can hold capitals and characters like '&' ("1840&Company"), and ids end up in our
// /listings/<id> URLs, so they are reduced to [a-z0-9-].
function safeSlug(slug: string): string {
  return slug
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// `angkop-greenhouse-xendit_` and so on. The slug part can't contain '_', so one company's
// prefix never matches another company's jobs ("foo_" is not a prefix of "foo-bar_123").
export function atsIdPrefix(ats: string, slug: string): string {
  return `angkop-${ats}-${safeSlug(slug)}_`
}

// Keeps only ids under a board that was read this run (see SourceFetchResult.coveredIdPrefixes).
export function filterToCoveredIds(ids: string[], coveredIdPrefixes: string[]): string[] {
  return ids.filter((id) => coveredIdPrefixes.some((prefix) => id.startsWith(prefix)))
}

// Employment type from a free-text label the company typed ("Permanent, Full-time",
// "Internship", "full_time"). Each comma- or slash-separated part is tried against the shared
// map; nothing recognised means null, and the ingest detects it from the posting text instead.
export function employmentTypeFromText(text: string | null): EmploymentType | null {
  if (!text) return null
  for (const part of text.split(/[,/]/)) {
    const mapped = EMPLOYMENT_TYPE_MAP[part.trim().toLowerCase().replace(/_/g, '-')]
    if (mapped) return mapped
  }
  return null
}

// Some boards list one job once per location (Workable repeats the same shortcode). Those
// entries are merged into one posting carrying every location, so a job is written once and
// still counts as Philippine if any of its locations is. Exported for tests.
export function mergeDuplicatePostings(postings: AtsPosting[]): AtsPosting[] {
  const byId = new Map<string, AtsPosting>()
  for (const posting of postings) {
    const existing = byId.get(posting.jobId)
    if (!existing) {
      byId.set(posting.jobId, { ...posting, locations: [...posting.locations] })
      continue
    }
    for (const location of posting.locations) {
      if (!existing.locations.includes(location)) existing.locations.push(location)
    }
    if (!existing.descriptionHtml) existing.descriptionHtml = posting.descriptionHtml
  }
  return [...byId.values()]
}

// For boards that return all their jobs in one response.
export function onePage(postings: AtsPosting[] | null): AtsPage | null {
  return postings === null ? null : { postings, hasMore: false }
}

// Turns one fetched posting into a listing, or null when it isn't a Philippine role or has no
// usable description. Exported for tests.
export function toListing(
  config: Pick<AtsSourceConfig, 'ats' | 'sourceName'>,
  company: AtsCompany,
  posting: AtsPosting
): NormalizedListing | null {
  if (!posting.locations.some(isPhilippineLocation)) return null

  // A bare country code ("PH", from Lever's `country`) is enough to keep a job but says little
  // on a listing page, so a fuller Philippine location is shown when the job has one.
  const location =
    posting.locations.find((value) => value.length > 2 && isPhilippineLocation(value)) ??
    'Philippines'
  return buildListing(config, company, posting, location)
}

// The listing for a posting wherever it is located, or null when it has no usable description.
export function buildListing(
  config: Pick<AtsSourceConfig, 'ats' | 'sourceName'>,
  company: AtsCompany,
  posting: AtsPosting,
  location: string | null
): NormalizedListing | null {
  const descriptionSections = buildDescriptionSections(posting.descriptionHtml)
  const description = flattenSections(descriptionSections)
  // A title alone embeds too poorly to match against, so a posting with no description is left
  // out rather than stored half-empty.
  if (!description) return null

  return {
    id: `${atsIdPrefix(config.ats, company.slug)}${posting.jobId}`,
    title: posting.title,
    // The registry's name, not the feed's, so one employer is always spelled the same way.
    company: company.name,
    description,
    descriptionSections,
    // No skill tags on these boards; withSkillFallback detects them from the description.
    requiredSkills: [],
    sourceName: config.sourceName,
    sourceUrl: posting.url,
    location,
    // Left to parseSalary, which reads pay from the posting text.
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: null,
    salaryPeriod: null,
    workSetup: posting.workSetup,
    employmentType: posting.employmentType
  }
}

type BoardRead = { postings: AtsPosting[]; failure: string | null }

// Reads every company's board, one request at a time with a pause between them, and keeps the
// Philippine roles. A board that fails (a dead slug answers 404) is logged and skipped; the
// source only fails when no board could be read at all.
export async function fetchAtsSource(config: AtsSourceConfig): Promise<SourceFetchResult> {
  let requestsMade = 0
  const politeGet = async (url: string, responseType: 'json' | 'text'): Promise<unknown> => {
    if (requestsMade > 0) await sleep(ATS_REQUEST_INTERVAL_MS)
    requestsMade++
    const response = await fetchWithTimeout(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: responseType === 'json' ? 'application/json' : 'application/rss+xml, text/xml'
      }
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return responseType === 'json' ? await response.json() : await response.text()
  }

  // Every page of one board. A failure after the first page keeps what was read, but the board
  // still counts as failed, since jobs on the unread pages can't be told apart from removed ones.
  const readBoard = async (company: AtsCompany): Promise<BoardRead> => {
    const postings: AtsPosting[] = []
    for (let page = 0; page < ATS_MAX_PAGES_PER_BOARD; page++) {
      let parsed: AtsPage | null
      try {
        const body = await politeGet(config.pageUrl(company.slug, page), config.responseType ?? 'json')
        parsed = config.parsePage(body, company.slug)
      } catch (error) {
        return { postings, failure: error instanceof Error ? error.message : 'request failed' }
      }
      if (parsed === null) return { postings, failure: 'unexpected response shape' }
      postings.push(...parsed.postings)
      if (!parsed.hasMore) return { postings, failure: null }
    }
    return { postings, failure: `more than ${ATS_MAX_PAGES_PER_BOARD} pages` }
  }

  // Fills in descriptions the list left out, for Philippine jobs only. A failed lookup fails
  // the board: the job is still listed, so leaving it out would make it look withdrawn.
  const addDetails = async (company: AtsCompany, postings: AtsPosting[]): Promise<string | null> => {
    const { detail } = config
    if (!detail) return null
    for (const posting of postings) {
      if (posting.descriptionHtml || !posting.locations.some(isPhilippineLocation)) continue
      try {
        const html = detail.parse(await politeGet(detail.url(company.slug, posting.jobId), 'json'))
        if (html === null) return `detail for ${posting.jobId}: unexpected response shape`
        posting.descriptionHtml = html
      } catch (error) {
        return `detail for ${posting.jobId}: ${error instanceof Error ? error.message : 'request failed'}`
      }
    }
    return null
  }

  const listings: NormalizedListing[] = []
  const coveredIdPrefixes: string[] = []
  const failed: Array<{ slug: string; reason: string }> = []
  const rejectedLocations = new Set<string>()

  for (const company of config.companies) {
    const read = await readBoard(company)
    const board = { ...read, postings: mergeDuplicatePostings(read.postings) }
    const failure = board.failure ?? (await addDetails(company, board.postings))
    if (failure) failed.push({ slug: company.slug, reason: failure })
    else coveredIdPrefixes.push(atsIdPrefix(config.ats, company.slug))

    for (const posting of board.postings) {
      const listing = toListing(config, company, posting)
      if (listing) listings.push(listing)
      else if (!posting.locations.some(isPhilippineLocation)) {
        for (const location of posting.locations) rejectedLocations.add(location)
      }
    }
  }

  if (failed.length > 0) logger.warn({ source: config.ats, failed }, 'Some ATS boards could not be read')
  logger.info(
    {
      source: config.ats,
      boards: config.companies.length,
      boardsRead: coveredIdPrefixes.length,
      philippineListings: listings.length,
      rejectedLocationSample: [...rejectedLocations].slice(0, ATS_REJECTED_LOCATION_SAMPLE)
    },
    'ATS boards read'
  )
  if (coveredIdPrefixes.length === 0) throw new Error(`No ${config.sourceName} board could be read`)

  // Every board that was read was read completely; boards that failed are left out of
  // coveredIdPrefixes, so the stale check never judges their jobs.
  return { listings, complete: true, capped: false, coveredIdPrefixes }
}
