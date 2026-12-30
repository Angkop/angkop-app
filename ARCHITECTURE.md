# Angkop MVP — Technical Architecture

How the local MVP actually works: what each service does, how Docker/Redis/Postgres fit
together, and the request flow end to end. Written against what's actually implemented
(Epics 1–6 of `SETUP.md`) — see `TECHSTACK.md` for the full planned stack and versions,
and `CLAUDE.md` for the overall project/thesis context.

---

## Services at a glance

```
apps/web        Next.js dashboard              :3000
apps/server     Express + Apollo GraphQL API   :4000
ml/             FastAPI ML microservice        :8000
apps/extension  Manifest V3 browser extension  (runs in Chrome, not a server)
packages/shared TypeScript types shared by web + server (not a running service)

docker compose  Postgres (db)                  :5432
                Redis (redis)                  :6379
```

One command starts all of it: `pnpm run dev:all` (`scripts/dev.sh`) — brings up Docker,
waits for Postgres/Redis to be ready, starts the ML service and waits for its health
check, then runs `turbo dev` for web + server. See that script for the exact sequencing.

---

## Where Docker fits in

Docker only runs the two **stateful** pieces: Postgres and Redis (`docker-compose.yml`,
root of the repo). Everything else (Next.js, Express, FastAPI) runs directly on the host
via `pnpm`/`uvicorn` — no Dockerfiles for those in this MVP, since the whole point was to
run locally without needing a Supabase account or any cloud provisioning.

- **`db` (postgres:16)** — plain Postgres, not Supabase. `SETUP.md`'s original plan
  assumed Supabase-hosted Postgres + pgvector; this MVP swaps that for a disposable local
  container so nothing requires an external account. Data persists in the named volume
  `angkop_db_data` across `docker compose down` / `up` (but not across `down -v`).
- **`redis` (redis:7)** — plain Redis, matches the original plan exactly (`SETUP.md` §11
  just said "run locally via Docker").

Nothing in `ml/` talks to Docker directly — see "Why the ML service doesn't touch
Postgres/Redis" below.

---

## Where Redis fits in

Redis has exactly one job: caching computed match scores, per the thesis's documented
24h-TTL design.

`apps/server/src/lib/redis.ts`:
- `getOrSetMatchScoreComponents(userId, jobIds, computeMissing)` — one Redis hash per user,
  `match-scores:v2:{userId}`, one field per job holding `"<semantic>,<collaborative>"`. It reads
  every job in one pipelined `HMGET`, hands only the misses to `computeMissing()`, and writes
  them back with `HSET`. The hash expires 24h after its first write (`EXPIRE ... NX`).
- `computeMissing()` (`scoreJobs` in `lib/score-job.ts`) computes the semantic score
  in Node: every live job's embedding is held in this process's memory (`lib/job-embeddings.ts`,
  doubles, read 250 at a time to stay inside the host's 512 MB, reloaded every 10 minutes, preloaded at boot, newly ingested jobs fetched on demand),
  and `lib/cosine.ts` does the same cosine-and-clamp as the ML service. The ML service is asked
  only for the collaborative half, `POST /collaborative/batch`, with job ids (about 150 kB for
  the whole catalog) instead of every job's 384 numbers (about 17 MB). It answers with the scores
  of the jobs the model was trained on; the rest have none and are ranked without it.
- What is cached is the semantic and collaborative scores, **not** the hybrid. The hybrid is
  blended on every read from the user's current interaction count and preference fit
  (`lib/preference-fit.ts`) with `blendHybridScore` (`@angkop/shared`), so a view, save,
  dismiss or preference change alters the next feed's scores without invalidating anything.
- `invalidateMatchScoresForUser(userId)` — a single `DEL` of that user's hash. Called only
  from the `completeOnboarding` GraphQL mutation, because skills/skillsText feed the semantic
  score of every job.
- Interactions (`logInteraction`, `saveJob`) do not invalidate.
- The weight constants live in `@angkop/shared` and `ml/app/config.py`;
  `apps/server/src/lib/match-blend.test.ts` fails if the two drift apart.

Earlier versions cached one key per (user, job) and wiped it on every interaction. That meant
every click triggered a full recompute, and each wipe scanned the whole keyspace.

---

## Where Postgres/Prisma fits in

Postgres is the single source of truth for everything structured: `User`, `UserProfile`,
`Job`, `Interaction`, `SkillGapRecord`, `SavedJob`, `SavedCourse`
(`apps/server/prisma/schema.prisma`). All soft delete (`deleted Boolean @default(false)`),
all queries filtered on it — no hard deletes. `SavedJob` carries the `ApplicationStatus`
enum (`PENDING` → `APPLIED` → `AWAITING_INTERVIEW` → `ONGOING_INTERVIEW` → `INTERVIEWED` →
`SUCCESSFUL`/`UNSUCCESSFUL`) plus free-text `tags` and an optional `interviewDate` — this
is Epic 8's data model, drafted but **not yet migrated** (see `SETUP.md`/commit history for
the manual `prisma migrate` step).

Prisma is only ever driven from `apps/server` — the ML service has no database client at
all (see below). `apps/server/prisma/seed.ts` loads the fixtures in `seed/*.json`
(`users.json`, `jobs.json`, `interactions.json`) — the **single source of truth** for
demo data, shared with the NCF training script (same fixed ids like `demo-user-1`,
`job-1` so Postgres and the trained model agree on who's who).

---

## The ML microservice (FastAPI) — and why it's stateless

`ml/app/main.py` mounts three routers, all pure computation, no persistence:

| Endpoint | What it does |
|---|---|
| `POST /embed` | Real Sentence-BERT (`all-MiniLM-L6-v2`) embedding, 384-dim |
| `POST /recommend` | Hybrid match score (see below) |
| `POST /skill-gap` | Per-skill cosine similarity gap detection |

**Deliberate simplification:** the ML service never talks to Postgres or Redis directly,
even though `SETUP.md`'s `.env` template implies it might (`DATABASE_URL`, `REDIS_URL`
were in the original plan). Express owns all persistence and passes whatever text/ids the
ML service needs straight in the request body. This keeps exactly one database client in
the whole system (Prisma, in `apps/server`) instead of two that could drift out of sync.

### Hybrid scoring (`app/routers/recommendations.py`)

```
semantic_score      = cosine_similarity(embed(user_skills_text), embed(job_text))
collaborative_score = NCF(user_idx, job_idx)   — or none if either id is unseen
                                                  (cold start), which makes its weight 0
collaborative_weight = min(0.1 + 0.05 × interaction_count, 0.6)
base_score           = collaborative_weight × collaborative_score
                        + (1 − collaborative_weight) × semantic_score
hybrid_score         = 0.8 × base_score + 0.2 × preference_fit   (in the Express API)
```

This is a real implementation of the thesis's stated design: collaborative signal gains
influence as a user accumulates interaction history; a brand-new user/job pair is
scored on meaning alone. See `ALGORITHM.md` §5 for preference fit.

### The NCF model (`app/models/ncf.py`, `scripts/train_ncf.py`)

A small, genuinely-trained NeuMF (GMF + MLP, per He et al. 2017) — embedding dim 8, MLP
`[16, 8]`. `.github/workflows/retrain-ncf.yml` retrains it offline from users' real activity:

1. `pnpm ncf:export` writes the interactions and semantic scores to a temporary file (ids only).
2. `ml/scripts/train_ncf.py` skips training when there is too little activity, and otherwise tests the
   model: each user's latest saved job is hidden and ranked among 99 others with the production blend.
   It is published only if that clearly beats semantic matching alone, and beats using another
   user's NCF scores (so a model that only learned what is popular is rejected).
3. `pnpm ncf:publish` uploads it to the `ml-weights` bucket as `versions/<version>/`, points
   `current.json` at it, waits for the ML service to load it (it checks every 5 minutes, during a
   request) and clears the cached match scores.

The weekly schedule is off until the repository variable `NCF_RETRAIN_ENABLED` is `true`. The repository
is public, so its logs hold counts only and the exported activity is never kept.

### Skill-gap detection — a deliberate deviation from the literal pseudocode

The thesis's Chapter 3 pseudocode says: `gap_vector = job_embedding - user_embedding`,
then take the top-k dimensions and map them to skill labels. That's not implemented
literally, because raw dimension-subtraction isn't meaningful for a generic, unlabeled
384-dim Sentence-BERT space — the axes aren't interpretable as specific skills.

What `app/routers/skill_gap.py` actually does: embed each of the job's `requiredSkills`
and each of the user's declared `skills` individually, then for each required skill take
its max cosine similarity against any user skill. Below a threshold (0.5), it's a gap.
This is still a genuine vector-based comparison (satisfies the thesis's own definition of
that term) — it just produces sensible, checkable output instead of noise.

### Concurrency — a real bug that was fixed

Two issues surfaced while load-testing this locally, both now fixed in
`app/services/embedder.py` / `app/services/ncf_service.py`:

1. **Thread oversubscription**: FastAPI runs sync route handlers in a thread pool
   (~40 concurrent). PyTorch's CPU ops are *also* internally multi-threaded by default.
   Ten concurrent `/recommend` calls (one dashboard load = one call per job) meant dozens
   of OS threads all fighting over the same CPU cores — severely enough that the process
   stopped responding to anything, including `/health`. Fixed with
   `torch.set_num_threads(1)` plus a lock serializing actual model calls.
2. **No warm-up**: the Sentence-BERT model loaded lazily on the first real request, so
   the first batch of concurrent requests landed mid-load. Fixed with a `startup` event
   that embeds one throwaway string at boot.

On the Express side, `apps/server/src/lib/concurrency.ts` (`mapWithConcurrency`) caps how
many `/recommend` calls fire at once (3) instead of firing all of a user's jobs
simultaneously — a second layer of protection against the same problem.

---

## Express API (`apps/server`)

- **Auth**: `POST /auth/dev-login` issues a JWT (via `jose`) for the seeded demo user —
  no Google OAuth/Supabase, by design, so the MVP runs without external accounts. Real
  Google OAuth 2.0 via Supabase Auth is still the documented production plan
  (`CLAUDE.md`); this is explicitly a stand-in, flagged with a `// SAFE:` comment in
  `src/routes/auth.ts`.
- **GraphQL** (`/graphql`, requires `Authorization: Bearer <token>`): `me`, `jobMatches`,
  `skillGaps`, `savedJobs`, `savedCourses` queries; `completeOnboarding`, `logInteraction`,
  `saveJob`, `unsaveJob`, `updateSavedJobStatus`, `setSavedJobInterviewDate`,
  `addSavedJobTag`, `removeSavedJobTag`, `saveCourse`, `unsaveCourse` mutations. This is
  what the dashboard talks to. `saveJob` both upserts the `SavedJob` row and records the
  same `Interaction('save')` event. `logInteraction('apply')` also saves the job as Applied, and
  moving a saved job past Pending records one `apply`. A missing or expired token answers 401.
- **REST**: `GET /api/match-score/:jobId` (single-job score lookup) and `/api/external-jobs`, for
  the extension's overlay. Both sit behind `requireAuth`: the extension's service worker sends the
  signed-in user's Supabase access token as `Authorization: Bearer`. The user
  always comes from the verified token, never from the request body or query string.
- **CORS**: permissive (`cors()`, no origin restriction) — a deliberate MVP simplification
  for the web app and the extension. Flagged as needing lockdown before any real
  deployment.

---

## Web dashboard (`apps/web`)

Next.js App Router, `modules/<page>/` pattern per `.claude/rules/coding-style.md`. Apollo
Client (`lib/apollo-client.ts`) attaches the JWT from `localStorage` to every GraphQL
request via a `setContext` auth link. Match score display follows
`.claude/rules/design.md`: always a %, always paired with a label, green/yellow/red at
70%/40% thresholds (`packages/shared`'s `getMatchLabel`).

Pages: `/dashboard` (job matches), `/skill-gaps`, `/applications` (Epic 8 — saved jobs
with status/tags/interview date, backed by the `savedJobs` query above), `/profile`.
Profile's onboarding-derived fields (location, education, experience, certifications,
projects, languages, preferences, resume filename) are real, migrated `UserProfile`
columns/relations (`apps/server/prisma/schema.prisma`), not mock data — same as
`SavedJob`/`SavedCourse`. The Profile page also supports importing a resume (PDF/DOCX)
to prefill these fields via Gemini — see `RESUME_EXTRACTOR.md` for that flow.

`public/demo/job-listing.html` is the sample employer page the seed jobs link to.

---

## Browser extension (`apps/extension`)

Manifest V3, vanilla JS, no build step. `src/overlay/overlay.js` renders the badge everywhere, in
a closed shadow root so the page can't read the score.

- **Angkop's own listing pages**: `src/content/content.js` watches the URL for
  `/listings/<id>` and asks the service worker for that job's score. It shows Save, Mark Applied and
  Dismiss, and logs no view, since the page logs its own.
- **External job boards** (Greenhouse, Lever, Ashby, Workable): `src/content/external.js` reads
  only the URL. `src/background/service-worker.js` makes every API call: `GET
  /api/external-jobs/lookup` maps the URL to an ingested job's id, then `/api/match-score/:jobId`, and the `saveJob`/`logInteraction`
  mutations for save, view, apply and dismiss. Save here does create a `SavedJob`.
- **Jobs Angkop doesn't have** (404 from the lookup): `GET /api/external-jobs/score` reads the
  posting from the board's public API with the ingest's own parsers (`lib/external-posting.ts`),
  embeds it and scores it. No `Job` or `Interaction` is written; only the score and the job's facts used by preference fit (location, salary, work setup...) are
  cached (24h).
  Save calls `POST /api/external-jobs`, which reads the posting again and stores it with
  `platform: 'external'` (`lib/job-platforms.ts`), then `saveJob`. External jobs are left out of
  the job catalog and `/listings`; opening one from the dashboard redirects to the original
  posting. If the ingest later finds the same job, it takes over the row (same id) and lists it.
  The ingest's stale check never looks at external jobs, so a closed one stays in Applications.
  A listed job that expires while someone has it saved becomes `external` for the same reason.
  Requests to one board are a second apart, whole boards (Ashby, Workable) are kept in memory for
  10 minutes, and each user gets 60 fetches an hour.
- **Session**: `src/content/session-sync.js` runs on Angkop's pages and passes the 1-hour access
  token (never the refresh token) to the service worker, which keeps it in
  `chrome.storage.session`. External pages never receive it. Once it expires with no Angkop tab
  open, the overlay asks the user to sign in.

---

## Real listings pipeline — sourcing job data without a ToS problem

Scraping the real JobStreet/LinkedIn/
Indeed DOM to get real data would mean depending on selectors that can change without
notice and, more importantly, operating against those platforms' own Terms of Service —
which generally prohibit automated scraping outright. Directly calling a job-board API
from Express would avoid the ToS problem but would stop demonstrating the actual thing the
extension is supposed to do (read a job listing page in the browser).

The middle path implemented here: ingest real listings from public job-board APIs into our
own Postgres, then **re-serve them on our own site** (`apps/web/app/listings/[jobId]`) for
the extension to score. Working on pages you serve yourself carries no third-party ToS
risk at all — the only remaining obligation is the sources' own terms, which come down to
"link back to the original posting," satisfied via the `sourceUrl` shown on each listing
page.

- `apps/server/src/scripts/ingest-jobs.ts` (`pnpm --filter @angkop/server run ingest:jobs`)
  — pulls **mostly Philippine listings** from Headcount Labs (PH-only API, free key) and from
  employers' public ATS careers boards (Greenhouse, Lever, Ashby, Workable, Manatal, Recruitee,
  Teamtailor, Pinpoint, BambooHR, Rippling; companies in `ingest/ats-companies.ts`, roles kept
  only when they have a Philippine location), plus a few international listings from RemoteOK
  and Arbeitnow (no key). Writes up to 20 new listings per PH source per run and 20 international
  listings in total (`pnpm ingest:international` writes a one-off batch of 100),
  splits descriptions into sections, computes a real embedding per listing via the ML
  service, and upserts them as `Job` rows with `platform: 'angkop'` plus `sourceName`/
  `sourceUrl` for attribution. Safe to re-run — upserts on a deterministic id
  (`angkop-headcountlabs-<id>`, `angkop-<ats>-<company>_<jobId>`).
- `GET /api/jobs`, `GET /api/jobs/:id` (`apps/server/src/routes/jobs.ts`) — unauthenticated
  on purpose, only return listed jobs with `sourceName` set, since these back a public-facing page rather than the
  authenticated dashboard.
- `/listings` and `/listings/[jobId]` (`apps/web/modules/listings-page`,
  `listing-detail-page`) — server-rendered, so the full HTML is present without waiting on
  client-side JS.
- `apps/extension/manifest.json` matches every Angkop page, because the web app moves between pages
  without a full load; `content.js` only acts on `/listings/<id>`.

---

## End-to-end request flow (dashboard job feed)

```
Browser (dashboard)
  → GraphQL query jobMatches (JWT in header)
    → Express: fetch jobs + profile + interaction count from Postgres (Prisma)
    → Redis: read every job's cached semantic and collaborative scores at once
        → for the misses:
            → cosine similarity in Node, from the stored job and profile embeddings
            → ML /collaborative/batch (NCF, only for users and jobs it knows)
            → Redis: cache both, 24h TTL
    → blend with interaction count and preference fit into hybrid_score
    → sort by hybrid_score, return to dashboard
  → render color-coded % + label per job
```

---

## Known simplifications (intentional, not oversights)

- Dev-only auth instead of Google OAuth/Supabase
- ML service has no direct DB/Redis access (stateless, Express-mediated)
- Skill-gap uses per-skill cosine similarity instead of literal embedding-dimension
  subtraction
- Epic 8 (saved jobs/status/tags/interview date/saved courses) is drafted — schema,
  GraphQL, resolvers, and the `/applications` page all exist — but the Prisma migration
  hasn't been run yet, and only the dashboard's Save button is wired to it; the browser
  extension's Save still only logs an `Interaction`, not a `SavedJob`
- Gemini cover letters are drafted for the user to copy or download (see `COVER_LETTER.md`);
  Angkop doesn't send email
- Permissive CORS

All flagged inline in code comments at the relevant file, not just here.
