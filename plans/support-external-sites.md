# Extension on external job sites (issue #6)

> Status: implemented 2026-12-28. The extension shows match scores on four external job boards.

## Approach

The extension reads only the page's URL. The server turns that URL into the id the nightly ingest stores the job under, and scores Angkop's own copy. No page content is read, stored or republished.

A job Angkop doesn't have is read on demand from the site's public API (the same endpoints and parsers as the nightly ingest), embedded, scored and dropped. No interaction is logged and nothing is stored in the database; the user's score and the job's structured facts (location, salary, work setup and similar, never its text) are cached for 24 hours.

If the user presses Save, the posting is stored as a `Job` with `platform: 'external'` and linked to that user. It stays out of the matches feed and `/listings`. This means Angkop can hold jobs from employers outside `ats-companies.ts` and outside the Philippines, but only ones a user chose to save.

## Sites (checked 2026-12-28)

| Site | Hosts | robots.txt | Terms |
|---|---|---|---|
| Greenhouse | `boards.greenhouse.io`, `job-boards.greenhouse.io` | Job pages allowed (`/embed/` disallowed on `boards`) | Master Subscription Agreement (Feb 1, 2026): binds customers |
| Lever | `jobs.lever.co` | Job pages allowed for general agents; some AI training crawlers blocked | Terms of Service (Aug 25, 2023): binds customers |
| Ashby | `jobs.ashbyhq.com` | Job pages allowed (`/meeting/`, `/b/`, `/api/` disallowed) | Customer Terms (Sep 29, 2025): binds customers |
| Workable | `apply.workable.com` | Allowed; `ai-train=no` | Terms (Nov 24, 2026): binds customers |

For all four: job pages are public with no login or CAPTCHA to get past, and the extension itself sends nothing to the site. The server's on-demand API reads are at least a second apart per site (Lever's API asks for `Crawl-delay: 1`), limited to 60 an hour per user, and Ashby and Workable boards are reused for 10 minutes.

**Open point:** none of the terms above mention visitors to public job pages, browser extensions or overlays, and no separate visitor terms were found. That is an absence of a prohibition, not a permission.

## Not included

- **LinkedIn, JobStreet, Indeed**: would need page content to be read, which is out of scope. Their terms were not checked.
- **Employers' own domains** (about 50 Greenhouse jobs, such as HelloFresh's): each one would need its own vetting and permission.
- **Other ATS sources** (Manatal, Recruitee, Teamtailor, Pinpoint, BambooHR, Rippling): not vetted for this yet.

## Adding a site

Vet it here, then update `apps/server/src/lib/external-job-url.ts`, `apps/extension/manifest.json` and `JOB_PATHS` in `apps/extension/src/content/external.js`.
