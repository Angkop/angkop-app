import type { BehaviorSignal } from '@angkop/shared'

export const TOP_BEHAVIOR_JOBS_LIMIT = 5

// Each interacted job is compared against every candidate, so only the strongest and most recent
// ones are kept to bound the work for a user with a long history.
export const MAX_BEHAVIOR_SIGNAL_JOBS = 50

// The rank blends how well a job matches the profile with how close it is to what the user
// engaged with. The badge still shows the hybrid score alone.
export const BEHAVIOR_RANK_WEIGHTS = {
  HYBRID: 0.5,
  AFFINITY: 0.5
} as const

export const BEHAVIOR_SIGNAL_REASONS: Record<BehaviorSignal, string> = {
  apply: 'Based on jobs you applied to',
  save: 'Based on jobs you saved',
  view: 'Based on jobs you viewed'
}
