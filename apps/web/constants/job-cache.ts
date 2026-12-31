// Root query fields computed from which jobs a user has saved: the saved lists and counts,
// the skill gap report built from them, the matches feed that excludes them, and the history.
export const SAVED_JOB_DERIVED_FIELDS = [
  'jobMatches',
  'savedJob',
  'savedJobs',
  'savedJobIds',
  'savedJobStats',
  'savedJobCount',
  'savedJobsUpNext',
  'skillGaps',
  'skillGap',
  'appliedJobCount',
  'journey',
  'interactionHistory'
]

// Computed from an application's status. Applying is also an entry in the history.
export const APPLICATION_STATUS_DERIVED_FIELDS = ['appliedJobCount', 'journey', 'interactionHistory']
