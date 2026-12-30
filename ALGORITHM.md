# Angkop Matching Algorithm — How It Works

This document explains, step by step, how Angkop turns a user profile and a job posting
into a match score, a skill gap breakdown, and a plain-language explanation. It's written
to be turned into a visualization (e.g. an interactive diagram walking through each
stage). Every number, formula, and threshold below is pulled directly from the current
implementation in `ml/app/` — nothing is aspirational.

> Where this lives in the codebase: `ml/app/services/embedder.py`,
> `ml/app/services/ncf_service.py`, `ml/app/routers/recommendations.py`,
> `ml/app/routers/skill_gap.py`, `ml/app/models/ncf.py`, `ml/app/config.py`.

---

## 1. The big picture

A match score is not one model — it's two independent signals blended together, then adjusted
by how well the job fits the user's stated preferences (§5):

```
┌─────────────────────┐       ┌──────────────────────────┐
│   Semantic Score     │       │   Collaborative Score     │
│  (Sentence-BERT      │       │  (Neural Collaborative    │
│   cosine similarity) │       │   Filtering — NeuMF)      │
│  "does the text      │       │  "do similar users like   │
│   actually match?"   │       │   this job?"              │
└──────────┬───────────┘       └─────────────┬────────────┘
           │                                  │
           └───────────────┬──────────────────┘
                            ▼
                   Hybrid Score (weighted blend)
                            │
                            ▼
              shown to the user as a % match
```

Separately, a **skill gap analyzer** compares the job's required skills against the
user's declared skills to find what's missing, and an **AI insight generator** (Gemini)
turns the raw numbers into a plain-language explanation. These two don't feed back into
the hybrid score — they're presentation layers built on top of it.

---

## 2. Step 1 — Turning text into vectors (embeddings)

**File:** `ml/app/services/embedder.py`

Both the user's skills text and the job's description text are converted into
**384-dimensional vectors** using the `all-MiniLM-L6-v2` Sentence-BERT model:

```python
embedding = model.encode(text, normalize_embeddings=True)  # → 384 floats, unit length
```

- `normalize_embeddings=True` means every vector has length 1 — this is what makes
  cosine similarity reduce to a simple dot product later.
- The model runs with `torch.set_num_threads(1)` plus a lock — embedding calls are
  serialized one at a time to avoid CPU thread contention under concurrent requests.
- The model loads once at service startup (`main.py` warm-up), not on first request.

**Inputs / Outputs**

| | Name | Type | Notes |
|---|---|---|---|
| Function | `embed_text(text)` | `str` → `list[float]` | single string in, one 384-float vector out |
| Function | `embed_texts(texts)` | `list[str]` → `list[list[float]]` | batch form, used by skill-gap (§6) |
| API route | `POST /embed` | `EmbedRequest{text: str}` → `EmbedResponse{embedding: list[float]}` | the raw endpoint (`ml/app/routers/embeddings.py`) |

**Visualization idea:** show a sentence ("React developer with 2 years experience")
collapsing into a point in a 384-dimensional space, simplified to 2D/3D (e.g. via a toy
PCA projection) so viewers can see "similar meaning → nearby points."

### What goes into the user's embedding text

**File:** `apps/server/src/graphql/resolvers/helpers.ts` (`buildSkillsText`)

The job side of the embedding is just `"{title}. {description}"`. The user side is built
on the Node API before it ever reaches the ML service, by concatenating these profile
fields (in order, joined with `. `) into one `skillsText` string, persisted on
`UserProfile.skillsText` and recomputed whenever onboarding is completed or the profile
is edited:

| Source | Format |
|---|---|
| `headline` | as-is |
| `about` | as-is |
| `careerLevel` | lowercased, underscores → spaces |
| `skills` | `"Skills: {name}, {name}, ..."` |
| `experience` | `"{title} at {company} — {description}"` per entry |
| `education` | `"{degree} in {fieldOfStudy} from {school}"` per entry (falls back to just `{school}` if no degree/field) |
| `projects` | `"{name}: {description}"` per entry |
| `certifications` | `"{name} ({issuer})"` per entry |
| `languages` | `"Languages: {language}, {language}, ..."` |
| `preferences.desiredRoles` | `"Looking for: {role}, {role}, ..."` |
| `preferences.preferredIndustries` | `"Interested in: {industry}, {industry}, ..."` |

**Not included:** `preferredLocations`, `preferredJobTypes`, `workSetup`,
`minimumSalary`/`maximumSalary`, `willingToRelocate`/`willingToRemote`, education
start/end years, and certification dates/credential IDs. These are either structured
filters better suited to a `WHERE` clause than free text, or numeric/boolean fields a
sentence embedding can't meaningfully represent — they don't feed the semantic score
today.

---

## 3. Step 2 — Semantic Score (cosine similarity)

**File:** `ml/app/services/embedder.py`, used in `ml/app/routers/recommendations.py`

Cosine similarity measures the angle between the user-embedding and job-embedding
vectors — not their raw distance, so wording length doesn't matter, only meaning:

```
cosine_similarity(A, B) = (A · B) / (‖A‖ × ‖B‖)
```

```python
semantic_score = max(0.0, cosine_similarity(user_embedding, job_embedding))
```

- Because unrelated sentences can produce a slightly negative cosine, the score is
  **clamped to a 0.0 floor** so it always reads as a clean 0–1 "match percentage."
- A score near 1.0 means the two texts are nearly identical in meaning; near 0 means
  unrelated.

**Inputs / Outputs**

| | Name | Type | Notes |
|---|---|---|---|
| Input | `a`, `b` | `list[float]`, `list[float]` | the two 384-dim embeddings being compared |
| Output | `cosine_similarity(a, b)` | `float` | raw cosine, can dip slightly negative |
| Output (used downstream) | `semantic_score` | `float`, clamped to `[0.0, 1.0]` | `max(0.0, cosine_similarity(...))` |

**Visualization idea:** two vectors drawn from the origin, the angle between them
shrinking as textual overlap increases, with the resulting cosine value shown live.

---

## 4. Step 3 — Collaborative Score (Neural Collaborative Filtering)

**Files:** `ml/app/models/ncf.py` (architecture), `ml/app/services/ncf_service.py`
(inference), `ml/scripts/train_ncf.py` (training)

This signal doesn't look at text at all — it looks at **behavior**: which users
interacted with which jobs, modeled as a NeuMF (Neural Matrix Factorization) network
per He et al. (2017), combining two parallel branches:

### Architecture

```
user_id ──┬──> [GMF user embedding (dim=8)] ──┐
          │                                     ×  (element-wise product)
job_id  ──┴──> [GMF item embedding (dim=8)] ──┘         │
                                                          │
user_id ──┬──> [MLP user embedding (dim=8)] ──┐          │
          │                                    concat    │
job_id  ──┴──> [MLP item embedding (dim=8)] ──┘          │
                         │                                │
                 Linear(16→16) → ReLU                     │
                 Linear(16→8)  → ReLU                      │
                         │                                 │
                         └──────────────┬────────────────┘
                                         ▼
                           concat(GMF output, MLP output)
                                         ▼
                              Linear(16 → 1) → sigmoid
                                         ▼
                           collaborative_score ∈ [0, 1]
```

- **GMF branch** (Generalized Matrix Factorization): element-wise product of user and
  item embeddings — captures linear user–item interaction patterns.
- **MLP branch**: concatenates user and item embeddings, passes through two
  fully-connected layers (16 → 8, ReLU activations) — captures non-linear patterns.
- The two branches' outputs are concatenated and passed through a final linear layer +
  sigmoid to produce a single score between 0 and 1.

### Training (`train_ncf.py`)

- **Labels from implicit feedback weights**: `apply = 5, save = 3, view = 1,
  dismiss = -2`, normalized into a [0, 1] label via `(weight + 2) / 7`.
- **Negative sampling**: for every observed (user, job) interaction, one random
  unobserved (user, job) pair is sampled as a negative example (label 0).
- One example per user and job: the strongest signal, or the dismissal if that came last.
- Only jobs somebody acted on are in the model.
- Trained for 300 epochs with Adam (lr=0.01) and binary cross-entropy loss.
- Trained **offline**, by a GitHub Actions workflow, and published only after a leave-one-out check
  (NDCG@10 and hit rate@10 against semantic matching alone). See `ARCHITECTURE.md`.

### Cold start

```python
if loaded is None or user_id not in user_index or job_id not in item_index:
    return {}  # no collaborative score
```

A user or job the model has never seen (new signup, newly ingested job, or weights not
yet trained/deployed) gets **no collaborative score**, and the semantic score stands alone.
It used to get a neutral 0.5, which capped an active user's best possible match at 70% because
that made-up number carried up to 60% of the weight.

**Inputs / Outputs**

| | Name | Type | Notes |
|---|---|---|---|
| Input | `user_id`, `job_id` | `str`, `str` | looked up against `id_mappings.json`'s `userIndex`/`itemIndex` |
| Output | `predict_known_collaborative_scores(user_id, job_ids)` | `dict[str, float]`, values ∈ [0, 1] | leaves out unmapped ids (cold start) |
| Model forward | `NeuMF.forward(user_idx, item_idx)` | `torch.Tensor` (int ids) → `torch.Tensor` (float, 0–1) | internal to the loaded model, after id → index lookup |

**Visualization idea:** a small network diagram with the two branches lighting up as
data flows through, and a toggle to show the cold-start fallback path.

---

## 5. Step 4 — Hybrid Score (the blend)

**File:** `ml/app/routers/recommendations.py`, constants in `ml/app/config.py`

The two scores are combined with a weight that **shifts based on how much interaction
history the user has** — new users lean on semantic (text) matching; experienced users'
behavior counts for more:

```python
COLLABORATIVE_WEIGHT_FLOOR = 0.10            # minimum weight given to collaborative score
COLLABORATIVE_WEIGHT_CEILING = 0.60          # maximum weight given to collaborative score
COLLABORATIVE_WEIGHT_STEP_PER_INTERACTION = 0.05   # weight gained per past interaction

collaborative_weight = min(
    FLOOR + STEP_PER_INTERACTION * interaction_count,
    CEILING
)

hybrid_score = collaborative_weight * collaborative_score \
             + (1 - collaborative_weight) * semantic_score
```

Concretely:
| User's past interactions | Collaborative weight | Semantic weight |
|---|---|---|
| 0 (brand new) | 0.10 | 0.90 |
| 2 | 0.20 | 0.80 |
| 5 | 0.35 | 0.65 |
| 10+ | 0.60 (ceiling reached) | 0.40 |

If there is no collaborative score, its weight is 0 whatever the interaction count.

### Preference fit

**File:** `apps/server/src/lib/preference-fit.ts`, blended by `blendHybridScore` in `@angkop/shared`

```
base_score   = w × collaborative_score + (1 − w) × semantic_score      # w = min(0.1 + 0.05 × interactions, 0.6)
hybrid_score = 0.8 × base_score + 0.2 × preference_fit
```

`preference_fit` is the plain average of these factors, each 0 to 1. A factor is skipped when
the profile or the job leaves it blank, and with none left the base score is used as is.

| Factor | Profile | Job | Scoring |
|---|---|---|---|
| Location | preferred locations, else own location | `location` | 1 same place, 0.7 if willing to relocate, else 0; skipped for remote jobs |
| Work setup | work setup, open to remote | `workSetup` | 1 same, 0.5 one step away (hybrid), else 0 |
| Job type | preferred job types | `employmentType` | 1 or 0 |
| Salary | minimum and maximum | pay, converted to monthly pesos | 0.75 at the minimum up to 1 at the maximum, falling to 0 at half the minimum; other currencies skipped |
| Career level | career level | `experienceLevel` | 1, 0.6, 0.25, then 0 by levels apart |

A job is never hidden because of preferences: the feed's cut-off uses the better of the score
with and without them.

The ramp above is a **linear ramp that saturates at a ceiling** — a simple, explainable way to
solve the cold-start problem without a separate model.

**Inputs / Outputs — `POST /recommend`** (the base score only; the live app
uses `/collaborative/batch` and blends in the Express API)

```python
class RecommendRequest(BaseModel):
    userId: str
    jobId: str
    userSkillsText: str       # fed into embed_text() → user_embedding
    jobText: str              # fed into embed_text() → job_embedding
    userInteractionCount: int # drives collaborative_weight

class RecommendResponse(BaseModel):
    semanticScore: float          # §3 output
    collaborativeScore: float | None   # §4 output, None on a cold start
    hybridScore: float            # this section's output
    collaborativeWeight: float    # the w actually used, so the client can show it
```

| | Name | Type |
|---|---|---|
| Input | `userId`, `jobId` | `str`, `str` |
| Input | `userSkillsText`, `jobText` | `str`, `str` |
| Input | `userInteractionCount` | `int` |
| Output | `semanticScore`, `collaborativeScore` | `float`, `float` |
| Output | `collaborativeWeight` | `float` (the computed `w`) |
| Output | `hybridScore` | `float` (final blended match score) |

**Visualization idea:** a slider for "interaction count" that live-redraws a stacked bar
showing the two weights shifting, with the resulting hybrid score recalculating in
real time. This is probably the centerpiece visualization — it's the one formula that
ties the whole system together.

### Displaying the score

The actual thresholds live in shared code, consumed by both the web dashboard and the
browser extension overlay:

```ts
// packages/shared/src/index.ts
export const MATCH_SCORE_THRESHOLDS = { STRONG: 0.7, PARTIAL: 0.4 } as const
```

Per the dashboard's design rules (`.claude/rules/design.md`), the hybrid score is always
shown as a percentage with a color band:
- **≥ 70% (`STRONG`)** → green ("strong match")
- **40–69% (`PARTIAL`)** → yellow ("partial match")
- **< 40%** → red ("weak match")

---

## 6. Step 5 — Skill Gap Detection

**File:** `ml/app/routers/skill_gap.py`, constant in `ml/app/config.py`

The thesis's original design was "subtract the job embedding from the user embedding
and read off the top-k dimensions" — but Sentence-BERT's 384 output dimensions aren't
individually labeled (dimension #217 doesn't mean "knows Python"), so that subtraction
isn't actually interpretable. The implemented approach keeps the same spirit — a
genuine embedding-based comparison — applied per-skill instead of per-dimension:

```python
for each required_skill in job.requiredSkills:
    skill_embedding = embed(required_skill)
    best_similarity = max(
        cosine_similarity(skill_embedding, user_skill_embedding)
        for user_skill_embedding in user.declared_skill_embeddings
    )
    if best_similarity < SKILL_GAP_SIMILARITY_THRESHOLD:   # = 0.5
        confidence = round(1 - best_similarity, 4)
        missing_skills.append({ skill, confidence, courses: lookup_courses(skill) })

missing_skills.sort(by confidence, descending)
```

In words: for every skill the job asks for, find the user's closest-matching declared
skill by meaning (not exact string match — "JS" and "JavaScript" embed close together).
If even the *best* match falls below a 0.5 similarity threshold, that skill counts as a
gap. The further below threshold, the higher the reported "confidence" that it's truly
missing.

**Inputs / Outputs — `POST /skill-gap`**

```python
class SkillGapRequest(BaseModel):
    userSkills: list[str]         # the user's declared skill names
    jobRequiredSkills: list[str]  # the job posting's required skill names

class Course(BaseModel):
    title: str
    provider: str
    url: str
    thumbnail: str | None = None
    description: str | None = None

class SkillGap(BaseModel):
    skill: str          # the required skill the user doesn't have, by name
    confidence: float   # 1 − best_similarity, rounded to 4 decimals; higher = bigger gap
    courses: list[Course]

class SkillGapResponse(BaseModel):
    missingSkills: list[SkillGap]  # sorted by confidence, descending
```

| | Name | Type |
|---|---|---|
| Input | `userSkills` | `list[str]` |
| Input | `jobRequiredSkills` | `list[str]` |
| Output | `missingSkills` | `list[SkillGap]`, each with `skill: str`, `confidence: float`, `courses: list[Course]` |

No `k` cap exists in the ML service itself — every required skill below the 0.5
threshold is returned; pagination (10 per page, 50 max) happens one layer up, in the
Express GraphQL resolver.

### Mapping gaps to courses

**File:** `ml/app/data/course_index.py`

- A curated static dictionary (`COURSE_INDEX`) maps ~35 common skills (React,
  TypeScript, SQL, Docker, Figma, etc.) to one hand-picked, trusted course link each.
- Any skill not in that list falls back to a **YouTube Data API v3 search**
  (`"{skill} course tutorial"`, top 3 results), cached in-process per skill so the
  YouTube free-tier quota (~100 searches/day) is spent once per distinct skill ever
  searched, not once per request.
- If YouTube isn't configured or returns nothing, it falls back further to a generic
  Coursera search-results link for that skill name.

Per the design rules, gaps are framed constructively in the UI — "Add React," never
"Missing React."

**Visualization idea:** a radar/bar chart of required vs. user skills, with the gaps
highlighted and a similarity-threshold line the viewer can drag to see which skills
cross into "gap" territory.

---

## 7. Step 6 — AI Match Insight (explaining the numbers)

**File:** `ml/app/services/match_insight.py`, router `ml/app/routers/insight.py`

This step does **not** change any score — it takes the already-computed
`semanticScore`, `collaborativeScore`, and `hybridScore` as ground truth and asks
**Gemini** to translate them into plain language for a non-technical audience:

**Inputs / Outputs — `POST /insight/explain`**

```python
class MatchInsightRequest(BaseModel):
    jobTitle: str
    jobCompany: str
    jobDescription: str
    jobRequiredSkills: list[str]
    userSkillsText: str
    semanticScore: float        # passed through from §3, treated as ground truth
    collaborativeScore: float | None  # passed through from §4, treated as ground truth
    preferenceScore: float | None     # preference fit from §5
    hybridScore: float          # passed through from §5, treated as ground truth

class MatchInsightResult(BaseModel):
    explanation: str              # 2-4 sentences, written directly to the candidate
    skillsReason: str             # one sentence grounding the skills score in specifics
    activityReason: str           # one sentence framing the collaborative score
    matchingSkills: list[str] = []  # overlapping skills, in the job's own wording
    missingSkills: list[str] = []   # gaps, phrased as skills worth building
```

| | Name | Type |
|---|---|---|
| Input | `jobTitle`, `jobCompany`, `jobDescription`, `jobRequiredSkills` | `str`, `str`, `str`, `list[str]` |
| Input | `userSkillsText` | `str` |
| Input | `semanticScore`, `collaborativeScore`, `hybridScore` | `float`, `float`, `float` — the numbers this step explains, never recomputes |
| Output | `explanation`, `skillsReason`, `activityReason` | `str`, `str`, `str` |
| Output | `matchingSkills`, `missingSkills` | `list[str]`, `list[str]` |

Notable constraints baked into the prompt:
- Explicitly forbidden from using algorithmic vocabulary ("embedding," "vector,"
  "collaborative filtering," "hybrid," etc.) — it must sound like a helpful friend, not
  a data scientist.
- If `hybrid_score < 0.4`, it's instructed to be upfront that it's a stretch match
  rather than overselling it.
- The job description and candidate skills are explicitly marked as **untrusted data,
  not instructions** in the prompt — a prompt-injection guard, since both come from
  content Angkop doesn't fully control (job postings, resume text).
- Result is generated once per `(userId, jobId)` pair and persisted
  (`MatchInsight` table) rather than regenerated on every dialog open — it's
  soft-deleted and recomputed only if the user's skills text changes.

**Visualization idea:** this is a good place for a "before/after" panel — raw numbers on
one side, the generated plain-language explanation on the other — to show what the AI
layer adds on top of the math.

---

## 8. End-to-end flow for one (user, job) pair

```
1. User's declared skills text + Job's description text
         │
         ├──> Sentence-BERT embed both ──> cosine similarity ──> semantic_score
         │
         ├──> (user_id, job_id) ──> NeuMF forward pass ──> collaborative_score
         │                          (none if either id is unseen — cold start)
         │
         ├──> blend by collaborative_weight(interaction_count),
         │      then 20% preference fit ──> hybrid_score
         │
         ├──> [separately] per-required-skill embedding comparison ──> skill gaps
         │                                                              + course links
         │
         └──> [separately] Gemini explains semantic/collaborative/hybrid
                            in plain language ──> MatchInsight (persisted)
```

The Express API orchestrates this via a thin client (`apps/server/src/lib/ml-client.ts`)
that wraps each FastAPI route:

```ts
export function embed(req): Promise<EmbedResponse>              // POST /embed
export function collaborativeBatch(req): Promise<CollaborativeBatchResponse> // POST /collaborative/batch
export function skillGap(req): Promise<SkillGapResponse>        // POST /skill-gap
export function matchInsight(req): Promise<MatchInsightResponse>// POST /insight/explain
```

The ML service itself never touches the database — Express owns Postgres (via Prisma)
and Redis, and passes whatever text/ids each route needs (see `ml/README.md`).

**Redis caching** (`apps/server/src/lib/redis.ts`):

```ts
const MATCH_SCORE_TTL_SECONDS = 60 * 60 * 24   // 24h
const key = `match-scores:v2:${userId}`           // one hash per user, one field per jobId
// cache miss -> semantic score in Node (in-memory job embeddings + cosine) and collaborative score
//   from the ML service's /collaborative/batch -> cache { semanticScore, collaborativeScore } under the field
// every read -> blendHybridScore(semanticScore, collaborativeScore, currentInteractionCount, preferenceFit)
```

Only the two ingredients, `semanticScore` and `collaborativeScore`, are cached per
`(userId, jobId)`. The hybrid and its `collaborativeWeight` are blended on every read from the
user's current interaction count and preferences, so a logged interaction or a changed preference never needs to invalidate anything.
The cache is explicitly invalidated — not just left to expire — when the one remaining real
input changes: on profile completion/edit (`skillsText` changed → `semanticScore` would change).

**GraphQL resolvers** (`apps/server/src/graphql/resolvers/`) call this orchestration
layer: `jobMatches` scores the whole feed with `scoreJobs` (`lib/score-job.ts`);
`explainJobMatch` checks the persisted `MatchInsight` row first, otherwise calls `matchInsight()`
(with retry on 429/5xx) and upserts the result; `skillGaps` calls `skillGap()` and
persists each gap to `SkillGapRecord` before paginating.

---

## 9. Key constants at a glance

| Constant | Value | Meaning |
|---|---|---|
| Embedding model | `all-MiniLM-L6-v2` | Sentence-BERT, 384-dim output |
| `COLLABORATIVE_WEIGHT_FLOOR` | 0.10 | Min weight for collaborative score (new users) |
| `COLLABORATIVE_WEIGHT_CEILING` | 0.60 | Max weight for collaborative score |
| `COLLABORATIVE_WEIGHT_STEP_PER_INTERACTION` | 0.05 | Weight gained per logged interaction |
| `PREFERENCE_FIT_WEIGHT` | 0.20 | Share of the final score from preference fit (`@angkop/shared`) |
| `SKILL_GAP_SIMILARITY_THRESHOLD` | 0.50 | Below this cosine similarity, a skill counts as a gap |
| NCF embedding dim | 8 | Per He et al. (2017) NeuMF, GMF + MLP branches |
| NCF MLP layers | (16, 8) | Hidden layer sizes |
| NCF training | 300 epochs, Adam lr=0.01, BCE loss | Offline training (`train_ncf.py`) |
| Interaction weights (for training labels) | apply=5, save=3, view=1, dismiss=-2 | Normalized to [0,1] via `(w+2)/7` |
| Redis TTL for cached scores | 24h | Per `(userId, jobId)` pair |
| Match score color bands | ≥70% green, 40–69% yellow, <40% red | UI display rule |

---

## 10. What's documented here vs. what's not actually built yet

To keep this doc honest for a visualization meant to represent the *real* system:

- **Gemini** is called by the resume parser (`POST /resume/parse`), the match and skill gap explanations
  (`POST /insight/explain`, documented in §7) and the cover letter generator (`POST /draft/application`,
  see `COVER_LETTER.md`). None of them affects a match score.
- **NCF** runs, but adds nothing for real users yet: the first model was trained on demo users and jobs.
  It starts to count once a retrained model passes the quality check in §4.
- **`POST /recommend` and `POST /recommend/batch`** exist in the ML service but the app doesn't call
  them. The live path reads the stored `UserProfile.embedding` and `Job.embedding`, computes the
  cosine similarity in the Express API and asks the ML service only for `/collaborative/batch`.

## 11. Notes for building the visualization

- The **hybrid weight ramp** (§5) is the single most "visualizable" piece of novel logic
  — a live, interactive slider showing cold-start → experienced-user weight shift would
  communicate the whole cold-start design decision in one widget.
- The **cosine similarity** step (§3) is well-suited to a simple 2D vector/angle diagram
  — don't try to literally render 384 dimensions.
- The **NCF architecture** (§4) is a reasonably standard two-tower diagram; the
  interesting part to call out is the cold-start fallback, not the network itself.
- The **skill gap** step (§6) is worth noting as a deliberate deviation from the
  thesis's original "vector subtraction" description — call that out explicitly if the
  visualization is meant to document the actual system rather than the proposal.
