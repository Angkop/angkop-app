# Angkop — Deployment Plan

Tracks Angkop's hosting. Everything runs in the cloud; nothing in production depends on a laptop. Update the checkboxes as each
phase completes. See `CLAUDE.md` and `.claude/rules/data-safety.md` for the rules this plan
follows (no `prisma migrate deploy` run by Claude, no hard deletes, etc.).

Stack: Supabase (DB) → Upstash (Redis) → Render (Express API) → Google Cloud Run
(FastAPI ML service) → Vercel (Next.js dashboard) → Google Cloud (OAuth + Gemini).

**Free trial deadline: March 31, 2027.** The ML service runs on Google Cloud's free trial credit and stops on
that day (see Phase 4). Never click Upgrade or Activate full account: that is what allows real charges.

---

## Phase 1 — Supabase (Database) ✅ DONE (fully complete)

- [x] Org + project created
- [x] Database password set (contains `#`, percent-encoded as `%23` in `DATABASE_URL`)
- [x] `DATABASE_URL` filled into `apps/server/.env`
- [x] `SUPABASE_URL` filled into `apps/server/.env`
- [x] `SUPABASE_SERVICE_KEY` filled into `apps/server/.env` (using the new **secret** key)
- [x] `NEXT_PUBLIC_SUPABASE_URL` filled into `apps/web/.env.local`
- [x] `NEXT_PUBLIC_SUPABASE_ANON_KEY` filled into `apps/web/.env.local` (using the new
      **publishable** key)
- [x] pgvector extension enabled (not used: embeddings are `Float[]` columns)
- [x] `DATABASE_URL` added to `ml/.env` (same value as server, same `%23` encoding)
- [ ] `prisma migrate deploy` run against this DB — **run by the user, not Claude**, once the
      schema is final and we're ready to go live (not before)

---

## Phase 2 — Upstash (Redis) ✅ DONE

- [x] Create free Redis database at upstash.com (Singapore region, matches Supabase)
- [x] Copy the `rediss://` TLS connection string
- [x] Fill `REDIS_URL` into `apps/server/.env` (replacing the local `redis://localhost:6379`)
- [x] Fill `REDIS_URL` into `ml/.env`

---

## Phase 3 — Render: Express API (`apps/server`) ✅ DONE

- [x] Create Render account, connect GitHub repo
- [x] New Web Service, root directory left blank (monorepo root), region Singapore
- [x] Build command: `pnpm install && pnpm --filter @angkop/server build`
- [x] Start command: `pnpm --filter @angkop/server start`
- [x] Env vars set in Render dashboard: `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`,
      `REDIS_URL`, `WEB_URL`, `ML_SERVICE_URL` and `ML_SERVICE_CREDENTIALS` (Phase 4)
- [x] First deploy succeeds
- [x] Fixed along the way (committed to repo, not just Render config):
  - `apps/server/package.json` — added `"postinstall": "prisma generate"` (Render's fresh
    install never generated the Prisma client, causing `job is of type 'unknown'` TS errors)
  - `apps/server/package.json` — fixed `start` script from `node dist/index.js` to
    `node dist/src/index.js` (tsc's `rootDir: "."` nests output under `dist/src/`, bug existed
    before this deploy but was never exercised since local dev uses `tsx` directly)
- [x] Memory: the free plan allows 512 MB, and the API was killed for passing it when it loaded every
      course embedding in one query. Embeddings are now read 250 at a time (`lib/embedding-batches.ts`)
- [ ] The free plan sleeps when idle, which makes the first request slow. An uptime monitor that opens
      `/health` every 5 minutes keeps it awake

---

## Phase 4 — ML Microservice (`ml/`) ✅ DONE (Google Cloud Run)

| | |
|---|---|
| Project | `angkop-ml-fc1fb9`, used only for this service |
| Service | `angkop-ml`, region `asia-northeast1` (Tokyo) |
| Address | `https://angkop-ml-al7o4cfh7a-an.a.run.app` |
| Size | 1 CPU, 2 GB memory, always exactly 1 instance (`min 1`, `max 1`) |
| Cost | About $0.65 of trial credit a day (estimate) |

- **Private.** Google refuses any request without a sign-in token. The Express API signs in as the
  `render-caller` service account, which may only call this service (`apps/server/src/lib/ml-auth.ts`).
  Its key is `ML_SERVICE_CREDENTIALS` in Render, base64-encoded.
- **Secrets** (`GEMINI_API_KEY`, `YOUTUBE_API_KEY`, `SUPABASE_SERVICE_KEY`) are in Secret Manager.
  `SUPABASE_URL` is a normal variable.
- **`max 1` protects the credit.** Google's default allows many instances. Keep it when redeploying.
- **Budget:** $30 a month, with emails at $15, $27 and $30. It only warns; it stops nothing.

Deploy a new version (Docker running, signed in with the project's Google account). Raise the tag each
time. Settings that aren't named stay as they are:

```bash
IMAGE=asia-northeast1-docker.pkg.dev/angkop-ml-fc1fb9/ml/angkop-ml:v2
docker build --platform linux/amd64 -t $IMAGE ml
docker push $IMAGE
gcloud run services update angkop-ml --image $IMAGE --region asia-northeast1 --project angkop-ml-fc1fb9
```

- [x] First version deployed and called by Render
- [ ] Deploy the version that loads retrained NCF models by itself. The live image (`v1`) is older than
      that change, so a newly published model isn't used until this is done
- [ ] The unused `angkop-ml` service on Render — suspend or delete it. It shares the free hours

**NCF retraining** is `.github/workflows/retrain-ncf.yml` (see `ARCHITECTURE.md`). It needs the repository
secrets `DATABASE_URL`, `REDIS_URL`, `SUPABASE_URL` and `SUPABASE_SERVICE_KEY`. The weekly run stays off
until the repository variable `NCF_RETRAIN_ENABLED` is `true`.

**Before March 31, 2027**, move the service or fall back to a laptop: run it locally, expose it with ngrok
(see `COMMANDS.md`), set `ML_SERVICE_URL` in Render to the tunnel and remove `ML_SERVICE_CREDENTIALS`.

Tried earlier: Render's free plan (512 MB is too little for Torch), Hugging Face Spaces (compute needs a
paid plan) and Fly.io (no free tier for new accounts).

---

## Phase 5 — Vercel: Web Dashboard (`apps/web`) ✅ DONE

- [x] Import repo into Vercel, root directory `apps/web`
- [x] Env vars: `NEXT_PUBLIC_API_URL` (Render API URL from Phase 3),
      `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- [x] First deploy succeeds, dashboard loads at `https://angkop-app.vercel.app/`

---

## Phase 6 — Wire services together ✅ DONE

- [x] Set `apps/server`'s `WEB_URL` (Render) to `https://angkop-app.vercel.app`
- [x] `ML_SERVICE_URL` points at the Cloud Run service (Phase 4)
- [x] Tightened `cors()` in `apps/server/src/index.ts` to `cors({ origin: process.env.WEB_URL })`
      — committed and pushed (`fix cors`)

---

## Phase 7 — Google Cloud Console

- [x] OAuth client for Google sign-in created, redirect URI set to Supabase's callback
- [x] Supabase → Authentication → Providers → Google enabled with that client's ID/secret
- [x] Redirect URLs registered (`/onboarding` for both local and the deployed Vercel domain)
- [ ] **Needs re-registering**: the OAuth redirect target moved from `/onboarding` to
      `/auth/callback` (which now checks for an existing profile and routes to
      `/dashboard` or `/onboarding` accordingly, instead of always landing on
      `/onboarding`) — add `/auth/callback` to Supabase's Redirect URLs allow-list for
      both local and the deployed Vercel domain
- [x] Real Google sign-in replacing dev-login — built and working (see git history: "feat:
      replace dev-login with real Google OAuth via Supabase Auth")
- [x] Found + closed a critical gap along the way: RLS was disabled on all 9 Supabase tables,
      meaning the public anon key could read/write everything directly via PostgREST,
      bypassing the Express API entirely. Fixed with `ALTER TABLE ... ENABLE ROW LEVEL
      SECURITY` on every table, no policies needed since Express/Prisma uses the
      RLS-bypassing `service_role` key.
- [x] Gemini API key: used by resume import, match and skill gap explanations, and cover letters. Linking
      the key's project to a billing account moves it off the free quota; the calls then fail with
      `prepayment credits are depleted`
- [ ] The consent screen's publishing status: while it is "Testing", only listed test users can sign in,
      which also shuts out the Chrome Web Store reviewer and the evaluation's respondents

---

## Phase 8 — Browser Extension (in review)

- [x] Production build: `pnpm build:extension` makes a separate copy that uses the live dashboard and API
      (see `COMMANDS.md`). `apps/extension` itself stays on localhost. Sign-in reuses the web app's
      session (`src/content/session-sync.js`)
- [x] Chrome Web Store developer account registered
- [x] Version 0.3.0 submitted for review on December 30, 2026
- [ ] Approved and published
- [ ] Each update needs a higher `version` in `apps/extension/manifest.json` and another review
- The privacy policy (`/privacy`), the store's privacy answers and what the extension does must always
  match. Changing what it collects means updating all three
