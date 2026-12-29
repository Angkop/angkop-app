import type { AtsCompany } from '@angkop/shared'
import {
  ASHBY_COMPANIES,
  GREENHOUSE_COMPANIES,
  LEVER_COMPANIES,
  WORKABLE_COMPANIES
} from '../scripts/ingest/ats-companies'
import { ATS_REQUEST_INTERVAL_MS, USER_AGENT } from '../scripts/ingest/constants'
import { sleep } from '../scripts/ingest/http'
import { parseAshbyBoard } from '../scripts/ingest/sources/ashby'
import { buildListing, type AtsPosting } from '../scripts/ingest/sources/ats'
import { parseGreenhouseBoard } from '../scripts/ingest/sources/greenhouse'
import { parseLeverBoard } from '../scripts/ingest/sources/lever'
import { parseWorkableBoard } from '../scripts/ingest/sources/workable'
import type { NormalizedListing } from '../scripts/ingest/types'
import type { ExternalAts, ExternalJobRef } from './external-job-url'

// Someone is waiting on the overlay, so this is shorter than the nightly ingest's timeout.
const POSTING_TIMEOUT_MS = 10_000
const BOARD_TTL_MS = 10 * 60_000
// A large board is several MB, so only a few are held at once.
const MAX_CACHED_BOARDS = 5

type PostingFeed = {
  // Stored as Job.sourceName, same as the ingest does.
  sourceName: string
  companies: AtsCompany[]
  url: (ref: ExternalJobRef) => string
  parse: (body: unknown) => AtsPosting[] | null
  // Ashby and Workable have no public single-job endpoint, so the employer's whole board is read
  // and kept briefly: someone browsing one employer's jobs then costs one request, not one each.
  wholeBoard: boolean
}

// The same public APIs and parsers the nightly ingest uses.
const POSTING_FEEDS: Record<ExternalAts, PostingFeed> = {
  greenhouse: {
    sourceName: 'Greenhouse',
    companies: GREENHOUSE_COMPANIES,
    url: ({ slug, jobId }) =>
      `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs/${encodeURIComponent(jobId)}`,
    parse: (body) => parseGreenhouseBoard({ jobs: [body] }),
    wholeBoard: false
  },
  lever: {
    sourceName: 'Lever',
    companies: LEVER_COMPANIES,
    url: ({ slug, jobId }) =>
      `https://api.lever.co/v0/postings/${encodeURIComponent(slug)}/${encodeURIComponent(jobId)}?mode=json`,
    parse: (body) => parseLeverBoard([body]),
    wholeBoard: false
  },
  ashby: {
    sourceName: 'Ashby',
    companies: ASHBY_COMPANIES,
    url: ({ slug }) => `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(slug)}`,
    parse: parseAshbyBoard,
    wholeBoard: true
  },
  workable: {
    sourceName: 'Workable',
    companies: WORKABLE_COMPANIES,
    url: ({ slug }) =>
      `https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(slug)}?details=true`,
    parse: parseWorkableBoard,
    wholeBoard: true
  }
}

const boards = new Map<string, { expiresAt: number; postings: Promise<AtsPosting[]> }>()
const nextRequestAt = new Map<ExternalAts, number>()

// Spaces out requests to one site however many users are browsing (Lever's robots.txt asks for a
// second between requests).
async function waitForTurn(ats: ExternalAts): Promise<void> {
  const now = Date.now()
  const turn = Math.max(now, nextRequestAt.get(ats) ?? 0)
  nextRequestAt.set(ats, turn + ATS_REQUEST_INTERVAL_MS)
  if (turn > now) await sleep(turn - now)
}

async function readPostings(ref: ExternalJobRef, feed: PostingFeed): Promise<AtsPosting[]> {
  await waitForTurn(ref.ats)
  const response = await fetch(feed.url(ref), {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    signal: AbortSignal.timeout(POSTING_TIMEOUT_MS)
  })
  if (response.status === 404) return []
  if (!response.ok) throw new Error(`${ref.ats} answered HTTP ${response.status}`)
  const postings = feed.parse(await response.json())
  if (!postings) throw new Error(`${ref.ats} sent an unexpected response shape`)
  return postings
}

function readBoard(ref: ExternalJobRef, feed: PostingFeed): Promise<AtsPosting[]> {
  const key = feed.url(ref)
  const cached = boards.get(key)
  if (cached && cached.expiresAt > Date.now()) return cached.postings

  const postings = readPostings(ref, feed)
  boards.delete(key)
  boards.set(key, { expiresAt: Date.now() + BOARD_TTL_MS, postings })
  // A Map keeps insertion order, so the first key is the oldest board.
  if (boards.size > MAX_CACHED_BOARDS) boards.delete(boards.keys().next().value!)
  // A failed read isn't kept, so the next visit tries again.
  postings.catch(() => {
    if (boards.get(key)?.postings === postings) boards.delete(key)
  })
  return postings
}

// The employer's name from our company list, or the board's slug made readable
// ("double-the-donation" -> "Double The Donation"): these APIs mostly leave the name out.
function companyFor(ref: ExternalJobRef, companies: AtsCompany[]): AtsCompany {
  const known = companies.find(({ slug }) => slug.toLowerCase() === ref.slug.toLowerCase())
  if (known) return known
  const name = ref.slug.replace(/[-_]+/g, ' ').trim().replace(/(^|\s)\S/g, (letter) => letter.toUpperCase())
  return { name, slug: ref.slug }
}

// One posting read live, built by the same code as an ingested one, so a job scores the same
// before and after it is ingested. Null when the site no longer lists the job or it has no
// description.
export async function fetchExternalListing(ref: ExternalJobRef): Promise<NormalizedListing | null> {
  const feed = POSTING_FEEDS[ref.ats]
  const postings = await (feed.wholeBoard ? readBoard(ref, feed) : readPostings(ref, feed))
  const posting = postings.find(({ jobId }) => jobId === ref.jobId)
  if (!posting) return null
  const location = posting.locations.find((value) => value.length > 2) ?? null
  return buildListing({ ats: ref.ats, sourceName: feed.sourceName }, companyFor(ref, feed.companies), posting, location)
}
