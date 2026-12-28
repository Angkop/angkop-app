// Job.platform for listings from the nightly ingest: shown to everyone.
export const LISTED_PLATFORM = 'angkop'

// Job.platform for a job a user saved from an external site that the ingest doesn't have. It shows
// up only through that user's own records (saved jobs, history, skill gaps), never in the matches
// feed or on /listings.
export const EXTERNAL_PLATFORM = 'external'

export type JobPlatform = typeof LISTED_PLATFORM | typeof EXTERNAL_PLATFORM
