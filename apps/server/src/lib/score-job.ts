import { EMBEDDING_DIMENSIONS, blendHybridScore, type BlendedScore, type PreferenceFit } from '@angkop/shared'
import { semanticScore, vectorNorm } from './cosine'
import { getJobEmbeddings, type JobEmbedding } from './job-embeddings'
import { collaborativeBatch } from './ml-client'
import { computePreferenceFit, type JobFacts } from './preference-fit'
import { prisma } from './prisma'
import { getOrSetMatchScoreComponents, type MatchScoreComponents } from './redis'

// A user who hasn't completed onboarding yet has no UserProfile row (and therefore no stored
// embedding), so they score against a neutral zero vector.
const ZERO_EMBEDDING: number[] = new Array(EMBEDDING_DIMENSIONS).fill(0)

export type ScorableJob = JobFacts & { id: string }

export type JobScore = BlendedScore & {
  preferenceFit: PreferenceFit | null
  // The score before preferences, which decide how a job ranks but never whether it is listed.
  scoreWithoutPreferences: number
}

type EmbeddingLoader = (jobIds: string[]) => Promise<Map<string, JobEmbedding>>

// Every match score in Angkop comes from here: the feed, the match page, Applications and the
// browser extension.
//
// Both embeddings are precomputed (Job.embedding at ingestion, UserProfile.embedding on profile
// save), so the semantic half is plain math here and the ML service is only asked for the
// collaborative half, with ids instead of every job's 384 numbers.
//
// What is cached is those two scores. The interaction count and the preferences are applied to them
// on every call, so an action or a preference change shows up without invalidating anything. The
// caller passes the count in, so it can run alongside the queries it already makes.
export async function scoreJobs(
  userId: string,
  jobs: readonly ScorableJob[],
  interactionCount: number,
  loadEmbeddings: EmbeddingLoader = getJobEmbeddings
): Promise<Map<string, JobScore>> {
  if (jobs.length === 0) return new Map()

  const [preferences, components] = await Promise.all([
    prisma.userProfile.findFirst({
      where: { userId, deleted: false },
      select: { location: true, careerLevel: true, preferences: true }
    }),
    getOrSetMatchScoreComponents(
      userId,
      jobs.map((job) => job.id),
      async (missingJobIds) => {
        const [embeddings, profile, collaborative] = await Promise.all([
          loadEmbeddings(missingJobIds),
          prisma.userProfile.findFirst({ where: { userId, deleted: false }, select: { embedding: true } }),
          collaborativeBatch({ userId, jobIds: missingJobIds })
        ])

        const userVector = Float64Array.from(profile && profile.embedding.length > 0 ? profile.embedding : ZERO_EMBEDDING)
        const userNorm = vectorNorm(userVector)
        const trainedScores = new Map(Object.entries(collaborative.scores))
        const computed = new Map<string, MatchScoreComponents>()
        for (const [jobId, { vector, norm }] of embeddings) {
          computed.set(jobId, {
            semanticScore: semanticScore(userVector, userNorm, vector, norm),
            collaborativeScore: trainedScores.get(jobId) ?? null
          })
        }
        return computed
      }
    )
  ])

  const scores = new Map<string, JobScore>()
  for (const job of jobs) {
    const component = components.get(job.id)
    if (!component) continue
    const { semanticScore: semantic, collaborativeScore: collaborative } = component
    const preferenceFit = computePreferenceFit(preferences, job)
    scores.set(job.id, {
      ...blendHybridScore(semantic, collaborative, interactionCount, preferenceFit?.score ?? null),
      preferenceFit,
      scoreWithoutPreferences: blendHybridScore(semantic, collaborative, interactionCount).hybridScore
    })
  }
  return scores
}

// One job's score for the extension's overlay. `loadEmbeddings` is only called when the score isn't
// cached.
export async function scoreJobForUser(
  userId: string,
  job: ScorableJob,
  loadEmbeddings?: EmbeddingLoader
): Promise<JobScore | null> {
  const interactionCount = await prisma.interaction.count({ where: { userId, deleted: false } })
  const scores = await scoreJobs(userId, [job], interactionCount, loadEmbeddings)
  return scores.get(job.id) ?? null
}
