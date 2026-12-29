import type { EmploymentType, WorkSetup } from '@prisma/client'

// Nightly run (see ingest-jobs-service.ts): the most listings each source writes per run, new
// ones plus removed ones that reappeared in its feed. Listings already live never count.
// `--full` lifts it for backfills.
export const DAILY_NEW_JOBS_PER_SOURCE = 20

// The most live listings per source re-written in one run because their source edited them. Each
// needs a new embedding, so a source that rewords its whole feed is caught up over several nights.
export const MAX_REFRESHED_PER_SOURCE = 50

// International sources (RemoteOK, Arbeitnow) share one cap per nightly run instead of one each,
// split evenly between them. `--international=N` replaces it for a one-off run
// (`pnpm ingest:international` uses 100).
export const DAILY_NEW_JOBS_INTERNATIONAL = 20

// The most listings read from one international feed per run. RemoteOK returns its whole feed
// (under 100) in one request; Arbeitnow pages ~100-325 at a time.
export const INTERNATIONAL_MAX_FETCH = 1000

// Bounds how many Arbeitnow pages one run walks, in case its `next` link never runs out.
export const MAX_ARBEITNOW_PAGES = 20

// Arbeitnow's feed can't be read to the end (deep pages answer with a Cloudflare bot check, which
// we never get past), so a stored job missing from it can't be proven gone. Instead its jobs are
// removed once they are this old, and postings already this old are never ingested.
export const ARBEITNOW_MAX_AGE_DAYS = 30

// Every request to a source gets this long before it counts as that source failing.
export const FETCH_TIMEOUT_MS = 30_000

// Overlap guard: a Redis key held for the length of a run. The TTL only matters if a run
// dies without releasing it, so it is set well past how long a real run takes.
export const INGEST_LOCK_KEY = 'ingest:jobs:lock'
export const INGEST_LOCK_TTL_SECONDS = 60 * 60 * 2

// A source whose feed comes back with fewer listings than this looks broken (an outage page,
// a changed response shape) rather than genuinely empty, so it is never used to decide
// which stored jobs have disappeared.
export const STALE_MIN_FEED_SIZE = 20

// Stop a bucket after this many embedding/write failures in a row — the ML service is almost
// certainly down, and walking every remaining candidate would just fail each one slowly.
export const MAX_CONSECUTIVE_FAILURES = 5

// Headcount Labs ids are stored as `${HEADCOUNTLABS_ID_PREFIX}<their job_id>`.
export const HEADCOUNTLABS_ID_PREFIX = 'angkop-headcountlabs-'

// Stale check for Headcount Labs: one request per stored posting (1 per second). Every stored
// posting is checked each run up to this many (~16 minutes); past it, the oldest-checked go
// first and the rest rotate in on later nights. A live posting costs one record of the
// 100,000/month allowance; an expired one costs none.
export const HEADCOUNTLABS_STALE_CHECKS_PER_RUN = 900
// Redis sorted set of posting id -> when it was last checked, used to pick who goes next.
export const HEADCOUNTLABS_LAST_CHECKED_KEY = 'ingest:headcountlabs:last-checked'
export const MAX_DESCRIPTION_LENGTH = 1500

// Sent with every request to a source. We ingest into our own DB and re-serve the listings on
// apps/web's /listings pages (platform: 'angkop') for the extension to read — see
// ARCHITECTURE.md for why: reading our own site carries no third-party ToS risk, and each
// listing links back to the employer's original posting via sourceUrl.
export const USER_AGENT = 'Angkop-Thesis-Project/0.1 (educational use; github.com/angkop)'

// Headcount Labs (keyed API, Philippine listings only — see plans/add-ph-job-sources.md).
// Every job returned costs one record against a 100,000/month free allowance, so this is
// deliberately small for now. It must stay a multiple of HEADCOUNTLABS_PAGE_SIZE: their docs
// require the same page size on every request of one cursor walk, so we always ask for full
// pages and trim afterwards instead of shrinking the last page's limit.
export const HEADCOUNTLABS_MAX_JOBS = 300
export const HEADCOUNTLABS_PAGE_SIZE = 100
// Free tier allows 1 request per second across the whole account.
export const HEADCOUNTLABS_REQUEST_INTERVAL_MS = 1100

// Headcount Labs' `work_arrangement` values we can compare directly. Anything else
// (`source_unmapped`, `source_omitted`, values we haven't seen) stays null.
export const HEADCOUNTLABS_WORK_SETUP_MAP: Record<string, WorkSetup> = {
  in_person: 'ONSITE',
  hybrid: 'HYBRID',
  remote: 'REMOTE'
}

// Maps free-text employment labels from the ATS boards (see employmentTypeFromText) to our
// EmploymentType enum (the same enum UserPreference.preferredJobTypes uses) so the two sides
// can be compared directly. Unrecognized values stay null rather than being guessed at.
export const EMPLOYMENT_TYPE_MAP: Record<string, EmploymentType> = {
  'full-time': 'FULL_TIME',
  'full time': 'FULL_TIME',
  'part-time': 'PART_TIME',
  'part time': 'PART_TIME',
  contract: 'CONTRACT',
  contractor: 'CONTRACT',
  internship: 'INTERNSHIP',
  intern: 'INTERNSHIP',
  freelance: 'FREELANCE'
}

// Company ATS boards (Greenhouse, Lever, Ashby; see sources/ats.ts). One request per company,
// this far apart, which also honours Lever's robots.txt `Crawl-delay: 1`.
export const ATS_REQUEST_INTERVAL_MS = 1000

// An ATS source whose Philippine listings come to fewer than this is not used to decide which
// stored jobs are gone. Lower than STALE_MIN_FEED_SIZE because one ATS covers only a few dozen
// companies, and most of each board is outside the Philippines.
export const ATS_STALE_MIN_FEED_SIZE = 5

// Stops reading one board after this many pages (Manatal serves 20 jobs a page). A board that
// still has pages left counts as failed for the stale check.
export const ATS_MAX_PAGES_PER_BOARD = 100

// How many rejected location strings each ATS source logs per run, so Philippine places the
// filter misses can be spotted and added to ph-location.ts.
export const ATS_REJECTED_LOCATION_SAMPLE = 25

// The ATSs' work-setup fields (Lever and Ashby `workplaceType`, Pinpoint `workplace_type`,
// Teamtailor `remoteStatus`), lowercased. Anything else (Lever's `unspecified`, a missing value)
// stays null and is detected from the posting text instead.
export const ATS_WORK_SETUP_MAP: Record<string, WorkSetup> = {
  onsite: 'ONSITE',
  'on-site': 'ONSITE',
  on_site: 'ONSITE',
  hybrid: 'HYBRID',
  remote: 'REMOTE',
  // Teamtailor's `remoteStatus` for a fully remote job. Its `none` and `temporary` stay null.
  fully: 'REMOTE'
}

// Ashby's `employmentType` values. `Temporary` has no match in our enum and stays null.
export const ASHBY_EMPLOYMENT_TYPE_MAP: Record<string, EmploymentType> = {
  FullTime: 'FULL_TIME',
  PartTime: 'PART_TIME',
  Intern: 'INTERNSHIP',
  Contract: 'CONTRACT'
}
