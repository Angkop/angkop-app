# Angkop — Project Context

## What Is Angkop

Angkop is a BS Computer Science thesis project (Lyceum of Alabang, July 2026) by:
- Osio, Brave John M.
- Rosales, Karl Nathan R.
- Victoria, Jan Paul Andre
- Ydel, Blessed Monica A.

It is a **multi-platform hybrid job matching and career recommendation system** designed for Filipino job seekers — especially fresh graduates and first-time workforce entrants — who struggle to match their actual competencies against job listings due to keyword-based platform limitations.

---

## Core Problem

Existing job platforms (JobStreet, Indeed, LinkedIn, etc.) use **keyword-based search**, so a "React developer" never matches a posting for a "front-end engineer" even though they're the same role. The burden of interpreting job postings falls entirely on the job seeker. In the Philippines, this contributes to extended unemployment and underemployment among fresh graduates who lack skills not because suitable roles are absent, but because they have no intelligent means of finding them.

---

## Solution Architecture

Angkop operates as **two coordinated services** plus a browser extension:

### 1. Browser Extension (Data Capture Layer)
- Built with **Manifest V3** (content scripts + background service worker)
- On **Angkop's own job listing pages**, reads the listing's id from the URL; the job is one Angkop has already ingested and hosts itself
- On **four vetted external job boards** (Greenhouse, Lever, Ashby, Workable), reads **only the page's URL**, never its content. The server maps that URL to a job Angkop already ingested. A job Angkop doesn't have is read on demand from that board's public API, scored and dropped. Only if the user presses Save is it stored, as a `Job` with `platform: 'external'`: it shows in the Applications of users who saved it, and never in the matches feed or on `/listings`. Any query that lists jobs to everyone must leave that platform out. Sites and vetting: `plans/support-external-sites.md`
- Runs on no other site, and never scrapes any page
- Injects a match-score overlay directly onto those pages
- Logs weighted implicit feedback events:
  - Application > Save > View > Dismissal
- Sends behavior events to the Express API (views on Angkop's own pages are logged by the page itself)

### 2. Data Sourcing Layer (Job Ingestion)
- A scheduled ingestion process pulls job postings from **public job-listing APIs** — mostly **Philippine postings** (Headcount Labs, and employers' public ATS careers-board feeds such as Greenhouse, Lever and Workable), plus a small number of **international postings** (RemoteOK, Arbeitnow) — sources explicitly built for external reuse
- Ingested postings are written into Angkop's own PostgreSQL database and served through Angkop's own listing pages
- Angkop does **not** scrape or otherwise access any third-party job platform (JobStreet, LinkedIn, Indeed, etc.) directly
- Any candidate source is checked against the **Data Source Vetting Criteria** (below) before being added

### 3. Express API (Application Layer)
- **Node.js + Express.js** REST + **GraphQL (Apollo Server)**
- Handles: Google OAuth authentication, profile CRUD, job ingestion/tracking, application tracking (status + custom tags)
- Orchestrates calls to the FastAPI ML microservice, including the Gemini-based cover letter generator (see **Cover Letter Drafts** below)
- Data access via **Prisma ORM** → **PostgreSQL (Supabase)**

### 4. FastAPI ML Microservice (Intelligence Layer)
- **Python + FastAPI**
- Hosts four sub-components:
  - **Embedding Generator**: loads `all-MiniLM-L6-v2` (Sentence-BERT), outputs 384-dimensional vectors
  - **Hybrid Ranking Engine**: combines Sentence-BERT cosine similarity score + NCF collaborative score (the Express API then blends in preference fit)
  - **Skill Gap Analyzer**: vector subtraction (job embedding − user embedding), maps missing dimensions to course recommendations
  - **Application Draft Generator**: calls the Gemini API with the job description + user profile to draft a cover letter

### 5. Web Dashboard (Presentation Layer)
- **React.js** SPA, queries Express API via GraphQL
- Shows: ranked job matches, skill gap roadmap, course recommendations, application history
- Save, dismiss, or delete job listings; track application status (pending, applied, awaiting interview, ongoing interview, interviewed, successful, unsuccessful) with custom tags
- Review, edit, copy and download AI-generated cover letters
- Accessible on both desktop and mobile browsers (no native app)

### 6. Data & Caching Layer
- **PostgreSQL on Supabase** for storing 384-dim embeddings as `Float[]` columns (no pgvector extension in use)
- **Prisma ORM** for schema management (soft-deletes only — no hard deletes)
- **Redis** for caching computed match scores and recommendation lists (TTL = 24h)

---

## Data Source Vetting Criteria

Any additional public API considered for the ingestion process is evaluated against every criterion below before it's added as a data source:
- Publicly documented API built for external reuse (a free API key is acceptable; no end-user login or personal data involved)
- No sensitive or personal information is collected
- Where published, `robots.txt` permits automated access to the relevant endpoints
- Terms of Service explicitly permit, or do not prohibit, automated/programmatic access
- Intended use (powering job recommendations for job seekers) is consistent with what the source permits
- Data is exposed through a stable, documented interface — not one designed only for manual browsing
- Requests are made at a reasonable frequency that doesn't place undue load on the source
- No bypassing authentication, CAPTCHA, or other access controls
- Only structured fields needed for matching (title, description, location, etc.) are stored — retrieved content is never republished wholesale

## Cover Letter Drafts

- The FastAPI microservice's Application Draft Generator calls the **Gemini API** with the job description and the user's profile to produce a tailored cover letter
- Drafts are returned to the web dashboard as **editable text**; the user copies or downloads the letter and applies on their own
- Angkop **never sends email** and never requests a Gmail scope

---

## Core ML Approach

### Semantic Matching — Sentence-BERT
- Converts user skill profiles and job descriptions into sentence-level embeddings
- Compares them via **cosine similarity** to capture meaning, not just surface keywords
- Model: `all-MiniLM-L6-v2`

### Collaborative Filtering — Neural Collaborative Filtering (NCF)
- Based on He et al. (2017) NeuMF architecture (GMF + MLP)
- Learns from implicit user-job interaction history (views, saves, applications)
- Trained offline (`.github/workflows/retrain-ncf.yml`), published only if it ranks better than semantic matching alone, then loaded by FastAPI
- Requires sufficient interaction data; new users receive less refined recommendations (cold start)

### Hybrid Ranking
```
base_score   = w × collaborative_score + (1 − w) × semantic_score      # w = min(0.1 + 0.05 × interactions, 0.6)
hybrid_score = 0.8 × base_score + 0.2 × preference_fit
```
- The collaborative signal gains weight as interaction history grows. When the NCF model has never seen the user or the job, `w` is 0 and the semantic score stands alone.
- `preference_fit` averages how well the job's location, work setup, job type, salary and career level match the profile, using only the factors both sides state (`apps/server/src/lib/preference-fit.ts`). With nothing to compare, `hybrid_score = base_score`. It lowers a job's rank but never hides it.
- One formula, one place: `blendHybridScore` in `@angkop/shared`, called by `apps/server/src/lib/score-job.ts`.

### Skill Gap Detection
```
required_skills = saved_jobs.requiredSkills   # source tags, topped up with known skill names found in the description
for skill in required_skills:
    similarity = max(cosine(embed(skill), embed(user_skill)) for user_skill in user_skills)
    if similarity < 0.5: missing_skills.append(skill)          # ml/app/routers/skill_gap.py
recommended_courses[skill] = top_3(cosine(embed(skill), course.embedding) >= 0.45)   # apps/server/src/lib/course-match.ts
                             + curated index / YouTube / search link as fallback   # ml/app/data/course_index.py
```
Comparing each required skill's own embedding against the user's skill embeddings replaced literal top-k dimensions of (job_embedding − user_embedding), which aren't meaningful for unlabeled Sentence-BERT dimensions.

---

## Real-Time Match Score Flow

1. Browser extension reads the page's URL, on Angkop's own listing pages or a vetted external job board, and the Express API maps it to an ingested job (or, if there is none, to a posting it reads from the board's public API)
2. Express API checks Redis cache for `(user_id, job_id)` pair
3. Cache miss → Express API computes cosine similarity from the stored job and profile embeddings, and FastAPI returns the NCF score if it knows the user and job
4. Express API caches those two scores in Redis (24h TTL)
5. Express API blends them with preference fit into the hybrid score, on every read
6. Browser extension displays score as overlay on the page

---

## Tech Stack Summary

| Layer | Technology |
|---|---|
| Browser Extension | Manifest V3, JavaScript |
| Backend API | Node.js, Express.js, Apollo Server (GraphQL) |
| ML Microservice | Python, FastAPI, PyTorch, Sentence-Transformers |
| Web Dashboard | React.js |
| Primary DB | PostgreSQL (Supabase) |
| ORM | Prisma |
| Cache | Redis |
| Auth | Google OAuth 2.0 via Supabase Auth; the extension reuses the web app's session (one Supabase-issued JWT) |
| AI Draft Generation | Google Gemini API |
| Model Training | GitHub Actions (offline) |
| Hosting | Vercel (dashboard), Render (API), Google Cloud Run (ML service) — see `DEPLOYMENT.md` |

---

## Job Data Sources

Angkop never scrapes or accesses third-party job platforms directly. All job listings come from **public job-listing APIs**, vetted against the Data Source Vetting Criteria above, ingested into Angkop's own database, and served through Angkop's own listing pages. The browser extension reads only page URLs, on those pages and on the vetted external job boards.

Angkop lists **mostly Philippine jobs**, plus a small share of international ones. Every PH source is either Philippine-only or filtered to roles located in the Philippines before anything is stored; the international sources share a small nightly cap.

Current sources (see `apps/server/src/scripts/ingest/`):
1. Headcount Labs (Philippine listings, free API key)
2. Employers' public ATS careers-board feeds, for the companies listed in `apps/server/src/scripts/ingest/ats-companies.ts`: Greenhouse, Lever, Ashby, Workable, Manatal, Recruitee, Teamtailor, Pinpoint, BambooHR and Rippling. Each board is global, so only roles with a Philippine location are kept (`ph-location.ts`).
3. International (no key): RemoteOK and Arbeitnow public job-board APIs. Together they contribute at most 20 listings per nightly run (`DAILY_NEW_JOBS_INTERNATIONAL`); `pnpm ingest:international` runs a one-off batch of 100.

Each PH source contributes at most 20 new listings per nightly run (`DAILY_NEW_JOBS_PER_SOURCE`).

Checked and not used: SmartRecruiters (its API's `robots.txt` disallows automated access), Breezy (no description in its feed, only HTML pages) and Workday (company-hosted sites, not a documented API).

Future expansion is limited to adding more vetted public APIs to this list — it does not involve visiting or scraping additional third-party websites.

## Course Data Sources

Skill gaps are matched to courses by embedding (`apps/server/src/lib/course-match.ts`): each missing skill's embedding is compared with every stored course's title + description, the 3 closest above the threshold are shown, and the ML service's curated list / YouTube / search link fill in when nothing is close enough. `pnpm ingest:courses` keeps the `Course` table in sync, nightly in `.github/workflows/ingest-jobs.yml` (see `apps/server/src/scripts/courses/`). Every stored course has an https link. Vetted against the same criteria as the job sources:
1. **Microsoft Learn Catalog API** (free, no key): ~5,500 learning paths, courses and modules, mostly tech. Microsoft announced this endpoint's deprecation from June 2026 (replacement needs Entra ID); stored courses are kept if it stops.
2. **free-programming-books** (EbookFoundation, CC BY 4.0): ~1,300 free programming/CS courses from its English course list on GitHub; shown under the site that hosts each one.
3. **OpenStax** (public CMS API): ~80 free textbooks — business, nursing, college success, science, math.
4. **Open Textbook Library** (University of Minnesota; its license file permits all usage with CC BY attribution): ~2,000 open textbooks across every subject. Its robots.txt asks for 120 s between requests, so 10 pages are read per night (a full pass takes ~3 weeks, or one ~7-hour `--full` run).
5. **YouTube Data API v3** (existing key): fallback from the ML service for skills nothing above matches.

All are credited on the Skill Gap page. Checked and not used: Coursera's catalog API (`robots.txt` disallows `/api/`), MIT Learn (terms forbid bulk download), edX (partner credentials only), Udemy (Affiliate API closed to new clients in 2025), OpenLearn (blocks automated requests), cs-video-courses (no license).

---

## Scope & Limitations

**In scope:**
- Philippine job listings, plus a small capped share of international listings
- Hybrid semantic + collaborative recommendation, adjusted by the user's job preferences
- Browser extension with match-score overlay on Angkop's own listing pages and on vetted external job boards (URL only)
- Job ingestion from vetted, public job-listing APIs
- Web dashboard (desktop + mobile browser)
- Skill gap detection mapped to course recommendations
- Profile, application (status + custom tags), and interaction tracking
- AI-generated cover letter drafts (Gemini) that the user edits, copies or downloads

**Out of scope:**
- Native mobile app (no push notifications, no offline)
- Scraping any third-party site, or running the extension on JobStreet, LinkedIn, Indeed or any site not vetted in `plans/support-external-sites.md`
- Sending application emails
- Hosting/creating learning content (maps to third-party courses only)
- Free-tier API/hosting limits apply

---

## Development Methodology

**Agile Scrum** with 2-week sprints. Team of 4, rotating Scrum Master role. Each sprint delivers a working, testable increment.

### Epics
1. Core Backend and Authentication
2. Browser Extension and Data Capture
3. Semantic Matching Engine
4. Collaborative Filtering and Personalization
5. Skill Gap Detection and Course Recommendations
6. Web Dashboard and Analytics

---

## Evaluation

- **40 respondents**: 30 job seeker end-users + 10 IT/AI experts
- Instrument: ISO/IEC 25010:2011 Software Evaluation Questionnaire
- Criteria: Functional Suitability, Reliability, Usability, Performance Efficiency, Maintainability, Security, Compatibility
- Scale: 5-point Likert, scored 1.00–5.00

---

## Key Rules for This Codebase

- **Soft-deletes only**: never call `prisma.*.delete` or `prisma.*.deleteMany` — set `deleted: true` instead
- No `any`, `as any`, `// @ts-ignore`, or `console.log` — CI will reject these
- Schema migrations and permission/auth changes require explicit user approval before proceeding
- For data fix scripts, use `/script-maker` and wrap destructive ops behind a `DRY_RUN` guard
- Before writing new code, check for an existing service — do not duplicate
- **No email sending**: Angkop only drafts cover letters — never add code that sends email or requests a Gmail scope

## Before Writing Code

- **Any work** → read `.claude/rules/coding-style.md`
- **Frontend / UI** → read `.claude/rules/design.md` first
- **Frontend forms, mutations, filters, performance** → use the `frontend-practices` skill (`.claude/skills/frontend-practices/`)
- **Data operations** → read `.claude/rules/data-safety.md`
- **Commits / PRs** → follow `.claude/rules/git-workflow.md`
- **Reviewing AI output** → read `.claude/rules/ai-collaboration.md`
