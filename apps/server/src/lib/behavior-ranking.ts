import { BEHAVIOR_SIGNALS, INTERACTION_WEIGHTS, type ApplicationStatus, type BehaviorSignal } from '@angkop/shared'
import { BEHAVIOR_RANK_WEIGHTS } from '../constants/behavior-ranking'
import { cosineSimilarity } from './cosine'
import type { JobEmbedding } from './job-embeddings'

const BEHAVIOR_SIGNAL_SET = new Set<string>(BEHAVIOR_SIGNALS)
const STRONGEST_SIGNAL_WEIGHT = Math.max(...BEHAVIOR_SIGNALS.map((signal) => INTERACTION_WEIGHTS[signal]))

export function isBehaviorSignal(eventType: string): eventType is BehaviorSignal {
  return BEHAVIOR_SIGNAL_SET.has(eventType)
}

function strongerSignal(current: BehaviorSignal | undefined, next: BehaviorSignal): BehaviorSignal {
  if (!current) return next
  return INTERACTION_WEIGHTS[next] > INTERACTION_WEIGHTS[current] ? next : current
}

// The strongest thing the user did with each job. A saved job past PENDING counts as applied, since
// the dashboard records applying through the status rather than an 'apply' event. A 'save' event
// for a job that is no longer saved only counts as a view. The result keeps the input order, so
// interactions passed newest first stay newest first within the same signal.
export function resolveStrongestSignals({
  interactions,
  savedJobs
}: {
  interactions: { jobId: string; eventType: string }[]
  savedJobs: { jobId: string; status: ApplicationStatus }[]
}): Map<string, BehaviorSignal> {
  const savedJobIds = new Set<string>()
  const signals = new Map<string, BehaviorSignal>()

  for (const { jobId, status } of savedJobs) {
    savedJobIds.add(jobId)
    signals.set(jobId, strongerSignal(signals.get(jobId), status === 'PENDING' ? 'save' : 'apply'))
  }

  for (const { jobId, eventType } of interactions) {
    if (!isBehaviorSignal(eventType)) continue
    const signal = eventType === 'save' && !savedJobIds.has(jobId) ? 'view' : eventType
    signals.set(jobId, strongerSignal(signals.get(jobId), signal))
  }

  return signals
}

// Keeps the strongest signals first, then the earliest in the given order, up to the limit.
export function selectSignalJobs(signals: Map<string, BehaviorSignal>, limit: number): Map<string, BehaviorSignal> {
  const ordered = Array.from(signals).sort(
    ([, firstSignal], [, secondSignal]) => INTERACTION_WEIGHTS[secondSignal] - INTERACTION_WEIGHTS[firstSignal]
  )
  return new Map(ordered.slice(0, limit))
}

export type BehaviorCandidate = {
  id: string
  hybridScore: number
}

export type RankedBehaviorJob = {
  jobId: string
  hybridScore: number
  rankScore: number
  signal: BehaviorSignal
}

type Affinity = {
  value: number
  signal: BehaviorSignal
}

// How close a candidate is to the jobs the user engaged with: for each of those jobs, its signal's
// weight (relative to an application) times its similarity to the candidate, keeping the highest.
// The job behind that highest value gives the reason. A job is never compared with itself.
function findAffinity(
  candidateId: string,
  candidateEmbedding: JobEmbedding,
  signalJobs: Map<string, BehaviorSignal>,
  embeddings: Map<string, JobEmbedding>
): Affinity | null {
  let best: Affinity | null = null
  for (const [signalJobId, signal] of signalJobs) {
    if (signalJobId === candidateId) continue
    const signalEmbedding = embeddings.get(signalJobId)
    if (!signalEmbedding) continue
    const similarity = Math.max(
      0,
      cosineSimilarity(candidateEmbedding.vector, candidateEmbedding.norm, signalEmbedding.vector, signalEmbedding.norm)
    )
    const value = (INTERACTION_WEIGHTS[signal] / STRONGEST_SIGNAL_WEIGHT) * similarity
    if (value > 0 && (!best || value > best.value)) best = { value, signal }
  }
  return best
}

// Inserts into a list kept sorted by rank, best first, and never longer than the limit. Ties keep
// the earlier candidate ahead, so the order is stable for the same inputs.
function insertRanked(ranked: RankedBehaviorJob[], next: RankedBehaviorJob, limit: number) {
  let index = ranked.length
  while (index > 0 && ranked[index - 1].rankScore < next.rankScore) index--
  if (index >= limit) return
  ranked.splice(index, 0, next)
  if (ranked.length > limit) ranked.pop()
}

// The top jobs by a blend of the hybrid score and behavior affinity, in one pass over the
// candidates. Candidates with no affinity to anything the user engaged with are left out, since
// there is no behavior to explain them with.
export function rankBehaviorJobs({
  candidates,
  signalJobs,
  embeddings,
  limit
}: {
  candidates: BehaviorCandidate[]
  signalJobs: Map<string, BehaviorSignal>
  embeddings: Map<string, JobEmbedding>
  limit: number
}): RankedBehaviorJob[] {
  const ranked: RankedBehaviorJob[] = []
  if (limit <= 0 || signalJobs.size === 0) return ranked

  for (const { id, hybridScore } of candidates) {
    const candidateEmbedding = embeddings.get(id)
    if (!candidateEmbedding) continue
    const affinity = findAffinity(id, candidateEmbedding, signalJobs, embeddings)
    if (!affinity) continue
    const rankScore = BEHAVIOR_RANK_WEIGHTS.HYBRID * hybridScore + BEHAVIOR_RANK_WEIGHTS.AFFINITY * affinity.value
    insertRanked(ranked, { jobId: id, hybridScore, rankScore, signal: affinity.signal }, limit)
  }

  return ranked
}
