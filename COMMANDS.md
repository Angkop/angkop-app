# Commands

All commands run from the **project root** unless noted.

## Docker (optional — fully-offline local Postgres + Redis)

```bash
docker compose up -d    # start local Postgres + Redis containers
docker compose down     # stop them (data persists in the named volume)
```

Not used by `dev:all` — `apps/server/.env` and `ml/.env` point `DATABASE_URL`/`REDIS_URL` at
the cloud Supabase/Upstash instances instead (see `DEPLOYMENT.md`), so this is only useful if
you deliberately want a fully-offline local DB (you'd need to repoint those env vars at
`localhost` yourself).

## Development

```bash
pnpm dev          # start all JS services (web + server) in parallel
pnpm run dev:all  # one command: ML service + web + server (against cloud Postgres/Redis)
```

> Signing in now requires a real Google account — the old instant dev-login stub was
> removed in favor of real Google OAuth via Supabase Auth. While the Google OAuth consent
> screen is in "Testing" mode, only accounts added as **Test users** in Google Cloud
> Console can sign in (see `DEPLOYMENT.md` Phase 7). Local sign-in works the same way as
> production — `http://localhost:3000/auth/callback` is registered as a redirect URL for it
> (that route checks whether the signed-in user already has a profile and sends them to
> `/dashboard` if so, `/onboarding` if not).

## ML Microservice (`ml/`)

Setup (one-time):
```bash
cd ml
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Run locally (separate terminal, inside `ml/`, venv active) — this is what `dev:all` also
runs internally:
```bash
uvicorn app.main:app --reload --reload-dir app --port 8000
```
Confirm it's up at http://localhost:8000/docs.

The deployed API doesn't use your local copy: it calls the one on Google Cloud Run. To deploy that one,
see `DEPLOYMENT.md` Phase 4.

Fallback only, if Cloud Run is down or its free trial has ended: with `uvicorn` running, open a tunnel,
set `ML_SERVICE_URL` in Render to its address and remove `ML_SERVICE_CREDENTIALS`. Both have to keep running.
```bash
ngrok http --url=https://<your-static-domain>.ngrok-free.dev 8000
```

### NCF retraining

Normally run from GitHub: **Actions → Retrain NCF → Run workflow** (a dry run unless you untick it). By hand:
```bash
pnpm --filter @angkop/server ncf:export /tmp/activity.json     # users' activity, ids only: delete it afterwards
cd ml && python scripts/train_ncf.py --data /tmp/activity.json --out /tmp/ncf
pnpm --filter @angkop/server ncf:publish /tmp/ncf <version>    # dry run; DRY_RUN=false really publishes
python -m unittest discover tests                              # inside ml/, tests the training and reload
```

## Build

```bash
pnpm build        # build all apps
```

## Lint

```bash
pnpm lint         # lint all apps
```

## Type Check

```bash
pnpm type-check   # TypeScript check across all apps
```

## Database (run inside `apps/server`)

> Claude can edit `prisma/schema.prisma` and run `db:generate`, but cannot run push, pull, or migrate commands — you must run those yourself.

```bash
npx prisma generate     # regenerate Prisma client after schema changes (also runs automatically on `pnpm install` via postinstall)
npx prisma studio       # open Prisma Studio to browse data
```

## Real listings (run inside `apps/server`, after migrating + seeding)

```bash
pnpm run ingest:jobs                  # pull Philippine postings (20 per source) + 20 international
pnpm run ingest:international         # one-off: 100 international postings (RemoteOK, Arbeitnow)
pnpm run ingest:jobs --dry-run        # fetch and report only, write nothing
pnpm run ingest:jobs --per-source=100 # a bigger cap for one run (partial backfill)
pnpm run wipe:jobs                    # dry run: count what a full job wipe would hide
DRY_RUN=false pnpm run wipe:jobs      # soft-delete every job listing
```

Browse them at http://localhost:3000/listings — the extension shows its score there too.

Run manually only — requires team agreement before executing:
```bash
npx prisma db push      # apply local schema to the database (dev only)
npx prisma db pull      # sync schema.prisma from the actual database
npx prisma migrate reset    # ⚠️  wipes and recreates the entire database
npx prisma migrate deploy   # ⚠️  runs pending migrations against the real DB
```

## Browser extension

| Version | Folder for "Load unpacked" | Calls |
|---|---|---|
| Local, shown as "Angkop (Local)" | `apps/extension` | localhost:3000 and localhost:4000 |
| Production, shown as "Angkop Job Match" | `apps/extension/dist/angkop` | the live dashboard and API |

```bash
pnpm build:extension    # writes the production folder above and the ZIP for the Chrome Web Store
```

Load either one from `chrome://extensions` (Developer mode → Load unpacked). Keep only one turned on:
on the external job sites both would show a score. Edit `apps/extension` only, never `dist`, and raise
`version` in `apps/extension/manifest.json` before each store upload.

## URLs (local)

| Service | URL |
|---|---|
| Dashboard | http://localhost:3000 |
| Real listings (extension demo target) | http://localhost:3000/listings |
| GraphQL API | http://localhost:4000/graphql |
| ML Service | http://localhost:8000/docs |

## URLs (deployed)

See `DEPLOYMENT.md` for the full setup history and rationale behind this split.

| Service | URL | Notes |
|---|---|---|
| Dashboard | https://angkop-app.vercel.app | Vercel |
| GraphQL API | https://angkop-server.onrender.com/graphql | Render |
| ML Service | https://angkop-ml-al7o4cfh7a-an.a.run.app | Google Cloud Run. Private: only the API can call it, so a browser gets a 403. See `DEPLOYMENT.md` Phase 4. |
| Database | Supabase (pooler connection) | — |
| Redis | Upstash | — |

.