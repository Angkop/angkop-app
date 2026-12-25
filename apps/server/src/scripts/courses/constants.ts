// Microsoft Learn Catalog API: public, no key, free under the Microsoft API Terms of Use.
// https://learn.microsoft.com/training/support/catalog-api
// Microsoft announced this endpoint's deprecation from June 2026 in favour of the Learn Platform
// API (which needs Entra ID sign-in); it still answers, and the ingest keeps stored courses if
// it stops.
export const MICROSOFT_LEARN_CATALOG_URL =
  'https://learn.microsoft.com/api/catalog/?type=courses,learningPaths&locale=en-us'

export const MICROSOFT_LEARN_PROVIDER = 'Microsoft Learn'

// The whole catalog (~1,000 items, ~1.4 MB) comes back in one response.
export const COURSE_FETCH_TIMEOUT_MS = 60_000

// A catalog with fewer items than this looks broken (an error page, a changed shape) rather
// than genuinely small, so it is never used to remove stored courses.
export const COURSE_STALE_MIN_CATALOG_SIZE = 200

// Course descriptions are trimmed to this many characters before storing and embedding.
export const MAX_COURSE_DESCRIPTION_LENGTH = 1000

// Overlap guard, same as the job ingest's.
export const COURSES_LOCK_KEY = 'ingest:courses:lock'
export const COURSES_LOCK_TTL_SECONDS = 60 * 60

// Stop after this many embedding failures in a row: the ML service is down.
export const MAX_CONSECUTIVE_EMBED_FAILURES = 5
