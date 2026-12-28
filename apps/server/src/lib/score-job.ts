import { EMBEDDING_DIMENSIONS, blendHybridScore, type RecommendResponse } from '@angkop/shared'
import { recommend } from './ml-client'
import { prisma } from './prisma'
import { getOrSetMatchScoreComponents } from './redis'

// A user with no stored embedding yet (no completed onboarding) scores against a neutral
// zero vector instead of re-embedding text on every overlay request - see the equivalent
// fallback in graphql/resolvers/helpers.ts.
const ZERO_EMBEDDING: number[] = new Array(EMBEDDING_DIMENSIONS).fill(0)

// One job's score for one user, for the extension's overlay - mirrors the scoring logic in the
// jobMatches GraphQL resolver. `getJobEmbedding` is only called when the score isn't cached.
export async function scoreJobForUser(
  userId: string,
  jobId: string,
  getJobEmbedding: () => Promise<number[]>
): Promise<RecommendResponse> {
  const [profile, interactionCount] = await Promise.all([
    prisma.userProfile.findFirst({ where: { userId, deleted: false } }),
    prisma.interaction.count({ where: { userId, deleted: false } })
  ])

  const userEmbedding = profile && profile.embedding.length > 0 ? profile.embedding : ZERO_EMBEDDING
  const componentsByJobId = await getOrSetMatchScoreComponents(userId, [jobId], async () => {
    const score = await recommend({
      userId,
      jobId,
      userEmbedding,
      jobEmbedding: await getJobEmbedding(),
      userInteractionCount: interactionCount
    })
    return new Map([[jobId, { semanticScore: score.semanticScore, collaborativeScore: score.collaborativeScore }]])
  })
  const { semanticScore, collaborativeScore } = componentsByJobId.get(jobId)!
  return blendHybridScore(semanticScore, collaborativeScore, interactionCount)
}
