import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import { INTERACTION_WEIGHTS, type InteractionEventType, type Platform } from '@angkop/shared'
import { prisma } from '../lib/prisma'
import { embed } from '../lib/ml-client'
import { logger } from '../lib/logger'
import { requireAuth } from '../middleware/authenticate'

const VALID_EVENT_TYPES: InteractionEventType[] = ['view', 'save', 'apply', 'dismiss']

type EventPayload = {
  eventType: InteractionEventType
  job: {
    platformJobId: string
    platform: Platform
    title: string
    company: string
    description: string
    url: string
    requiredSkills?: string[]
  }
}

export const eventsRouter = Router()

// Called by the browser extension with the signed-in user's Supabase JWT. The user always comes
// from the verified token, never from the request, so a caller can only log events as themselves.
eventsRouter.post('/', requireAuth, async (req, res) => {
  const body = req.body as Partial<EventPayload>

  if (!body.eventType || !VALID_EVENT_TYPES.includes(body.eventType)) {
    res.status(400).json({ error: `eventType must be one of ${VALID_EVENT_TYPES.join(', ')}` })
    return
  }
  if (!body.job?.platformJobId || !body.job.platform || !body.job.title) {
    res.status(400).json({ error: 'job.platformJobId, job.platform, and job.title are required' })
    return
  }

  const userId = res.locals.userId as string
  // Independent reads/writes - the job upsert's input is entirely body.job.*, never the
  // user lookup's result, so there's no data dependency between them. The one behavior
  // change: an unrecognized user now still upserts the job before the 404 below, instead
  // of short-circuiting first. Harmless here - Job is a shared catalog row, not user-owned
  // data, and would need to exist regardless of which user's event triggered it.
  const [user, job] = await Promise.all([
    prisma.user.findFirst({ where: { id: userId, deleted: false } }),
    prisma.job.upsert({
      where: {
        platform_platformJobId: {
          platform: body.job.platform,
          platformJobId: body.job.platformJobId
        }
      },
      update: {},
      create: {
        id: randomUUID(),
        platformJobId: body.job.platformJobId,
        platform: body.job.platform,
        title: body.job.title,
        company: body.job.company ?? 'Unknown Company',
        description: body.job.description ?? '',
        requiredSkills: body.job.requiredSkills ?? [],
        url: body.job.url,
        embedding: []
      }
    })
  ])

  if (!user) {
    // A valid session whose User row doesn't exist yet: the row is created on the first
    // dashboard (GraphQL) request after sign-in.
    res.status(404).json({ error: 'No Angkop account for this session yet. Open the dashboard first.' })
    return
  }

  // A job the upsert above just created (not already ingested - this route is a defensive
  // fallback, since the extension is only supposed to see jobs Angkop already ingested) has
  // no embedding yet. Unlike UserProfile.embedding, nothing downstream resolves a missing
  // Job.embedding to a neutral vector - cosine_similarity would throw on a length mismatch
  // the first time it's scored. Backfill it once, here, before it's ever read for scoring.
  let scorableJob = job
  if (job.embedding.length === 0) {
    const { embedding } = await embed({ text: `${job.title}. ${job.description}` })
    scorableJob = await prisma.job.update({ where: { id: job.id }, data: { embedding } })
  }

  const interaction = await prisma.interaction.create({
    data: {
      userId,
      jobId: scorableJob.id,
      eventType: body.eventType,
      weight: INTERACTION_WEIGHTS[body.eventType],
      platform: body.job.platform
    }
  })

  // No score-cache invalidation: the interaction count feeds the blend weight for every job,
  // but it is read live and applied to the cached semantic/collaborative scores on each read
  // (see scoreJobs in graphql/resolvers/helpers.ts), so the cached scores stay valid.

  logger.info({ userId, jobId: scorableJob.id, eventType: body.eventType }, 'Interaction logged')
  res.status(201).json({ interactionId: interaction.id, jobId: scorableJob.id })
})
