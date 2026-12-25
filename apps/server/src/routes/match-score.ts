import { EMBEDDING_DIMENSIONS, blendHybridScore } from '@angkop/shared'
import { Router } from 'express'
import { prisma } from '../lib/prisma'
import { getOrSetMatchScoreComponents } from '../lib/redis'
import { recommend } from '../lib/ml-client'
import { requireAuth } from '../middleware/authenticate'

// A user with no stored embedding yet (no completed onboarding) scores against a neutral
// zero vector instead of re-embedding text on every overlay request - see the equivalent
// fallback in graphql/resolvers/helpers.ts.
const ZERO_EMBEDDING: number[] = new Array(EMBEDDING_DIMENSIONS).fill(0)

export const matchScoreRouter = Router()

// Used by the browser extension's overlay, which sends the signed-in user's Supabase JWT —
// mirrors the scoring logic in the jobMatches GraphQL resolver for a single job. The user comes
// from the verified token only, so nobody can read another user's score.
matchScoreRouter.get('/:jobId', requireAuth, async (req, res) => {
  const userId = res.locals.userId as string
  // Express types a param as string | string[] once middleware sits before the handler.
  const jobId = String(req.params.jobId)
  const job = await prisma.job.findFirst({ where: { id: jobId, deleted: false } })
  if (!job) {
    res.status(404).json({ error: `Unknown jobId ${jobId}` })
    return
  }

  const [profile, interactionCount] = await Promise.all([
    prisma.userProfile.findFirst({ where: { userId, deleted: false } }),
    prisma.interaction.count({ where: { userId, deleted: false } })
  ])

  const userEmbedding = profile && profile.embedding.length > 0 ? profile.embedding : ZERO_EMBEDDING
  const componentsByJobId = await getOrSetMatchScoreComponents(userId, [job.id], async () => {
    const score = await recommend({
      userId,
      jobId: job.id,
      userEmbedding,
      jobEmbedding: job.embedding,
      userInteractionCount: interactionCount
    })
    return new Map([[job.id, { semanticScore: score.semanticScore, collaborativeScore: score.collaborativeScore }]])
  })
  const { semanticScore, collaborativeScore } = componentsByJobId.get(job.id)!

  res.json(blendHybridScore(semanticScore, collaborativeScore, interactionCount))
})
