# Plan: Philippine-only job sources (Headcount Labs + company ATS feeds)

> Status: implemented 2026-12-22. Angkop now lists Philippine jobs only. RemoteOK and Arbeitnow were removed, every existing job was soft-deleted (`pnpm wipe:jobs`), and the catalog is rebuilt from the sources below.

## Why

- Two-thirds of the catalog (Arbeitnow) was onsite jobs in Germany, often written in German, which our Filipino fresh-graduate users can't realistically apply for. RemoteOK added only ~50 jobs, many restricted to the US or EU.
- Headcount Labs alone gave us only the newest ~300 Philippine postings per run.
- Many Philippine employers publish their openings through an applicant tracking system (ATS) whose careers board is served from a public, unauthenticated feed. Reading those feeds directly gives us full job descriptions, which our embeddings and skill-gap analysis need.

## Sources

| Source | Companies | Feed | Description |
|---|---|---|---|
| Headcount Labs | — | `api.headcountlabs.com/v1/jobs?country=PH` (free key) | In list |
| Greenhouse | 42 | `boards-api.greenhouse.io/v1/boards/{slug}/jobs?content=true` | In list (HTML-escaped) |
| Lever | 24 | `api.lever.co/v0/postings/{slug}?mode=json` | In list |
| Ashby | 31 | `api.ashbyhq.com/posting-api/job-board/{slug}` | In list |
| Workable | 58 | `apply.workable.com/api/v1/widget/accounts/{slug}?details=true` | In list |
| Manatal | 38 | `careers-page.com/api/v1.0/c/{slug}/jobs/` (20 per page) | In list |
| Recruitee | 6 | `{slug}.recruitee.com/api/offers/` | In list |
| Teamtailor | 4 | `{slug}.teamtailor.com/jobs.rss` (RSS, paged) | In list |
| Pinpoint | 3 | `{slug}.pinpointhq.com/postings.json` | In list |
| BambooHR | 3 | `{slug}.bamboohr.com/careers/list` | One detail request per PH job |
| Rippling | 4 | `api.rippling.com/platform/api/ats/v1/board/{slug}/jobs` | One detail request per PH job |

Companies are listed in `apps/server/src/scripts/ingest/ats-companies.ts` (taken from a public CC0 registry of Philippine employers).

### Checked and not used

- **SmartRecruiters** (40 companies): `api.smartrecruiters.com/robots.txt` disallows every user agent except LinkedInBot. Fails the robots criterion.
- **Breezy** (10): the JSON feed has no descriptions; the only other source is the HTML job pages, which would mean scraping.
- **Workday** (66): company-hosted sites, not a documented API.

### Vetting notes (2026-12-22)

- `robots.txt`: Greenhouse disallows only `/embed/`; Lever allows all with `Crawl-delay: 1`; Workable, Recruitee, Breezy and BambooHR allow; Teamtailor and Pinpoint disallow only paths we don't use; Ashby, Manatal (careers-page.com) and Rippling publish none.
- Greenhouse, Lever, Ashby, Recruitee, Teamtailor and Pinpoint document these feeds for public use. **To confirm with the team:** Workable (widget API), Manatal, BambooHR and Rippling are the public feeds their own hosted careers pages load; check their terms against the vetting criteria.

## How it works

- `sources/ats.ts` reads every company's board one request at a time, 1 s apart (`ATS_REQUEST_INTERVAL_MS`), with an identifying `USER_AGENT`. It follows pages (Manatal, Teamtailor), parses RSS (Teamtailor) and fetches per-job details (BambooHR, Rippling).
- A board that fails (a dead slug answers 404) is logged and skipped. The source fails only if no board can be read.
- `ph-location.ts` keeps a job only when one of its locations is in the Philippines (word-boundary matching, so "PH" never matches inside "Memphis"; US and other look-alike place names are vetoed). A sample of rejected locations is logged each run.
- Listing ids are `angkop-{ats}-{slug}_{jobId}`. Stale removal only judges jobs from boards that were read successfully that night (`coveredIdPrefixes`), so a board that fails can't make its jobs look withdrawn.
- Each source writes at most `DAILY_NEW_JOBS_PER_SOURCE` (20) listings per nightly run, counting both new listings and wiped/stale ones that reappear in the feed. `--per-source=N` changes the cap for one run, and `--full` lifts it.
- No schema change and no migration.

## Commands

```bash
pnpm ingest:jobs                        # nightly run (also what the cron runs)
pnpm ingest:jobs --dry-run              # fetch and report only
pnpm ingest:jobs --source=manatal       # one source
pnpm ingest:jobs --per-source=100       # bigger cap for one run
DRY_RUN=false pnpm wipe:jobs            # soft-delete every job (dry run without DRY_RUN=false)
```

## Open questions for the team

1. **Showing descriptions.** We store full descriptions for matching and show them on our listing pages. Our rules say content is "never republished wholesale". Show the full sectioned description, or a trimmed version that leans on the Apply link?
2. **Terms check** for Workable, Manatal, BambooHR and Rippling (see vetting notes).
3. **Dead slugs.** Remove companies from `ats-companies.ts` once they have failed for a few runs (as of 2026-12-22: Greenhouse apolloio, auctane, extenteam; Ashby cursor, cygnify, va4u; Lever 1840&Company).
