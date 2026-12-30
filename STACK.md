# Angkop — Tech Stack

- **Next.js (React)** — powers the web dashboard where users view ranked matches, skill gaps, and application history.
- **Browser Extension (Manifest V3)** — shows a match-score overlay on Angkop's own listings and on Greenhouse, Lever, Ashby and Workable job pages. Reads only the page's address.
- **Node.js + Express.js** — serves the API for auth, profiles, job tracking, and scoring.
- **Apollo Server (GraphQL)** — lets the dashboard query exactly the data each screen needs.
- **Python + FastAPI** — hosts the ML microservice for embeddings, ranking, and skill gap analysis.
- **Sentence-BERT (`all-MiniLM-L6-v2`)** — embeds job and user text into 384-dim vectors for semantic matching.
- **PyTorch (NCF)** — learns a collaborative-filtering score from implicit user-job interactions.
- **Gemini API** — drafts tailored cover letters for user review.
- **PostgreSQL (Supabase)** — stores relational data and job/user embeddings as `Float[]` columns.
- **Prisma ORM** — manages schema and soft-delete-only database access.
- **Redis** — caches computed match scores and recommendation lists for 24 hours.
- **Google OAuth 2.0 (Supabase Auth)** — authenticates users on the web app; the extension reuses that session.
- **GitHub Actions** — runs the nightly job and course ingest, and retrains the NCF model offline.
- **Hosting** — Vercel (dashboard), Render (API), Google Cloud Run (ML service), Supabase (database), Upstash (Redis).
