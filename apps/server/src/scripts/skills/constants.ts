// ESCO (European Skills, Competences, Qualifications and Occupations), the European Commission's
// free skills and occupations classification. Public API, no key. https://esco.ec.europa.eu
export const ESCO_API_URL = 'https://ec.europa.eu/esco/api'

// Occupations per request. A page with `full=true` carries each occupation's skills, and pages of
// 10 already take ~13 seconds to answer, so pages stay small.
export const ESCO_PAGE_SIZE = 10

// Nightly cap: ~300 occupations (30 pages, ~7 minutes). ESCO has ~3,000, so a full pass takes
// about 10 nights and then starts over, which also picks up ESCO's rare updates.
// `--full` walks every page in one run.
export const ESCO_OCCUPATIONS_PER_RUN = 300

// Pause between ESCO requests, on top of their own response time.
export const ESCO_REQUEST_GAP_MS = 1000

// ESCO answers slowly; a page gets this long before it counts as failed.
export const ESCO_FETCH_TIMEOUT_MS = 90_000

// Retries for a page that fails (timeout or 5xx) before the run stops.
export const ESCO_PAGE_RETRIES = 2

// Never walk past this many pages, in case the total ESCO reports is wrong.
export const ESCO_MAX_PAGES = 1000

// Where the next run resumes, and when the current pass started (for removing occupations ESCO
// no longer lists once a pass completes).
export const ESCO_NEXT_PAGE_KEY = 'ingest:skills:esco:next-page'
export const ESCO_PASS_STARTED_KEY = 'ingest:skills:esco:pass-started'

// Overlap guard, same as the job ingest's.
export const SKILLS_LOCK_KEY = 'ingest:skills:lock'
export const SKILLS_LOCK_TTL_SECONDS = 60 * 60 * 2

// Stop after this many embedding failures in a row: the ML service is down.
export const MAX_CONSECUTIVE_EMBED_FAILURES = 5
