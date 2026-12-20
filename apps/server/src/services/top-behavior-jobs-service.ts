import type { PrismaClient } from '@prisma/client'
import type { Logger } from 'pino'
import { BEHAVIOR_SIGNALS, type BehaviorJobPick, type TopBehaviorJobs } from '@angkop/shared'
import {
  BEHAVIOR_SIGNAL_REASONS,
  MAX_BEHAVIOR_SIGNAL_JOBS,
  TOP_BEHAVIOR_JOBS_LIMIT
} from '../constants/behavior-ranking'
import { rankBehaviorJobs, resolveStrongestSignals, selectSignalJobs } from '../lib/behavior-ranking'
import type { JobEmbedding } from '../lib/job-embeddings'
import type { ScoredJob } from '../graphql/resolvers/helpers'

type TopBehaviorJobsDeps = {
  prisma: PrismaClient
  logger: Logger
  computeScoredJobs: (userId: string) => Promise<ScoredJob[]>
  getJobEmbeddings: (jobIds: string[]) => Promise<Map<string, JobEmbedding>>
}

// The user's top picks: jobs they have not saved or dismissed, ranked by their match score blended
// with how close each is to the jobs they viewed, saved and applied to. Scores come from the same
// cached components as the matches feed, so new interactions show up on the next read.
export class TopBehaviorJobsService {
  constructor(private readonly deps: TopBehaviorJobsDeps) {}

  async execute(userId: string): Promise<TopBehaviorJobs> {
    const { prisma, logger, computeScoredJobs, getJobEmbeddings } = this.deps

    const [interactions, savedJobs] = await Promise.all([
      prisma.interaction.findMany({
        where: { userId, deleted: false, eventType: { in: BEHAVIOR_SIGNALS }, job: { deleted: false } },
        select: { jobId: true, eventType: true },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.savedJob.findMany({
        where: { userId, deleted: false, job: { deleted: false } },
        select: { jobId: true, status: true },
        orderBy: { updatedAt: 'desc' }
      })
    ])

    const signals = resolveStrongestSignals({ interactions, savedJobs })
    if (signals.size === 0) return { items: [], hasInteractions: false }

    const signalJobs = selectSignalJobs(signals, MAX_BEHAVIOR_SIGNAL_JOBS)
    const candidates = await computeScoredJobs(userId)
    const candidateIds: string[] = []
    for (const { id } of candidates) candidateIds.push(id)
    const embeddings = await getJobEmbeddings([...candidateIds, ...signalJobs.keys()])

    const ranked = rankBehaviorJobs({ candidates, signalJobs, embeddings, limit: TOP_BEHAVIOR_JOBS_LIMIT })
    logger.debug(
      { userId, signalJobCount: signalJobs.size, candidateCount: candidates.length, pickCount: ranked.length },
      'Ranked top behavior jobs'
    )
    if (ranked.length === 0) return { items: [], hasInteractions: true }

    const jobs = await prisma.job.findMany({
      where: { id: { in: ranked.map(({ jobId }) => jobId) }, deleted: false },
      select: { id: true, title: true, company: true, sourceName: true }
    })
    const jobsById = new Map(jobs.map((job) => [job.id, job]))

    const items: BehaviorJobPick[] = []
    for (const { jobId, hybridScore, signal } of ranked) {
      const job = jobsById.get(jobId)
      if (!job) continue
      items.push({ job, hybridScore, reason: BEHAVIOR_SIGNAL_REASONS[signal] })
    }
    return { items, hasInteractions: true }
  }
}
