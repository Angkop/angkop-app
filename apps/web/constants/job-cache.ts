// Top picks are ranked from the user's views, saves, applications and dismissals.
export const TOP_BEHAVIOR_JOBS_FIELD = 'topBehaviorJobs'

// Root query fields computed from which jobs a user has saved: the saved lists and counts,
// the skill gap report built from them, the matches feed that excludes them, and top picks.
export const SAVED_JOB_DERIVED_FIELDS = [
  'jobMatches',
  'savedJobs',
  'savedJobIds',
  'savedJobStats',
  'savedJobCount',
  'skillGaps',
  TOP_BEHAVIOR_JOBS_FIELD
]
