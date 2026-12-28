import { Router, type Response } from 'express'
import { parseExternalJobUrl, type ExternalJobRef } from '../lib/external-job-url'
import { fetchExternalListing } from '../lib/external-posting'
import { EXTERNAL_PLATFORM } from '../lib/job-platforms'
import { logger } from '../lib/logger'
import { embed } from '../lib/ml-client'
import { prisma } from '../lib/prisma'
import { redis } from '../lib/redis'
import { scoreJobForUser } from '../lib/score-job'
import { requireAuth } from '../middleware/authenticate'
import type { NormalizedListing } from '../scripts/ingest/types'
import { writeListing } from '../scripts/ingest/write-listing'

// How many postings one user can have fetched from job sites per hour. Cached scores don't count.
const LIVE_FETCHES_PER_HOUR = 60
const HOUR_SECONDS = 60 * 60
const UNSUPPORTED_URL_MESSAGE = 'url must be a job page on a supported site'

class LiveFetchLimitError extends Error {}
class PostingNotFoundError extends Error {}

export const externalJobsRouter = Router()

function readRef(url: unknown): ExternalJobRef | null {
  return typeof url === 'string' ? parseExternalJobUrl(url) : null
}

async function countLiveFetch(userId: string): Promise<void> {
  const key = `external-jobs:fetches:${userId}:${Math.floor(Date.now() / 1000 / HOUR_SECONDS)}`
  const replies = await redis.multi().incr(key).expire(key, HOUR_SECONDS).exec()
  if (Number(replies?.[0][1] ?? 0) > LIVE_FETCHES_PER_HOUR) throw new LiveFetchLimitError()
}

// Reads a posting from the job site, counting it against the user's hourly allowance.
async function readListing(userId: string, ref: ExternalJobRef): Promise<NormalizedListing> {
  await countLiveFetch(userId)
  const listing = await fetchExternalListing(ref)
  if (!listing) throw new PostingNotFoundError()
  return listing
}

function sendFailure(res: Response, error: unknown, ref: ExternalJobRef): void {
  if (error instanceof PostingNotFoundError) {
    res.status(404).json({ error: 'The job site no longer lists this job' })
  } else if (error instanceof LiveFetchLimitError) {
    res.status(429).json({ error: 'Too many new jobs checked this hour' })
  } else {
    logger.warn({ error, jobId: ref.id }, 'Could not read an external job')
    res.status(502).json({ error: 'Could not read this job right now' })
  }
}

// Tells the browser extension which Angkop job an external job page is showing, and whether this
// user already saved it. Read-only: opening a page never stores a job.
externalJobsRouter.get('/lookup', requireAuth, async (req, res) => {
  const ref = readRef(req.query.url)
  if (!ref) {
    res.status(400).json({ error: UNSUPPORTED_URL_MESSAGE })
    return
  }

  const userId = res.locals.userId as string
  const job = await prisma.job.findFirst({
    where: { id: ref.id, deleted: false },
    select: { id: true, savedBy: { where: { userId, deleted: false }, select: { id: true } } }
  })
  if (!job) {
    res.status(404).json({ error: 'This job is not in Angkop' })
    return
  }
  res.json({ jobId: job.id, saved: job.savedBy.length > 0 })
})

// Scores a job Angkop doesn't have. The posting is dropped once it is embedded; only the user's
// score is kept, in the 24h score cache.
externalJobsRouter.get('/score', requireAuth, async (req, res) => {
  const ref = readRef(req.query.url)
  if (!ref) {
    res.status(400).json({ error: UNSUPPORTED_URL_MESSAGE })
    return
  }

  const userId = res.locals.userId as string
  try {
    const score = await scoreJobForUser(userId, ref.id, async () => {
      const listing = await readListing(userId, ref)
      return (await embed({ text: `${listing.title}. ${listing.description}` })).embedding
    })
    res.json(score)
  } catch (error) {
    sendFailure(res, error, ref)
  }
})

// Stores a job Angkop doesn't have, called only when the user presses Save. The extension then
// calls the saveJob mutation with the id. The posting comes from the job site's API, never from
// the request, so nobody can store made-up text; and as an EXTERNAL_PLATFORM job it stays out of
// every other user's feed.
externalJobsRouter.post('/', requireAuth, async (req, res) => {
  const { url } = (req.body ?? {}) as { url?: unknown }
  const ref = readRef(url)
  if (!ref) {
    res.status(400).json({ error: UNSUPPORTED_URL_MESSAGE })
    return
  }

  try {
    // Already ingested, or saved by someone else, since the page was opened.
    const existing = await prisma.job.findFirst({ where: { id: ref.id, deleted: false }, select: { id: true } })
    if (!existing) {
      const [listing, skills] = await Promise.all([
        readListing(res.locals.userId as string, ref),
        prisma.skill.findMany({ where: { deleted: false }, select: { name: true } })
      ])
      await writeListing(
        { prisma, embed },
        listing,
        skills.map((skill) => skill.name),
        { platform: EXTERNAL_PLATFORM, url: listing.sourceUrl }
      )
    }
    res.status(existing ? 200 : 201).json({ jobId: ref.id })
  } catch (error) {
    sendFailure(res, error, ref)
  }
})
