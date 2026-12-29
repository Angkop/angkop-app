---
title: Angkop ML Microservice
emoji: 🧠
colorFrom: blue
colorTo: purple
sdk: docker
app_port: 7860
---

# Angkop ML Microservice

FastAPI service hosting Sentence-BERT embeddings, the hybrid (semantic + collaborative)
match score, and skill-gap detection. See `SETUP.md` §10 at the repo root for the
original checklist this follows.

## Setup

```bash
cd ml
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python scripts/train_ncf.py   # trains the small NCF model on seed/interactions.json
uvicorn app.main:app --reload --reload-dir app --port 8000
```

Confirm it's up at `http://localhost:8000/docs`.

## Notes

- `/embed` uses real Sentence-BERT (`all-MiniLM-L6-v2`, 384-dim).
- `/collaborative/batch` is what the server's job feed calls: it takes a user id and job ids and returns the
  NCF score for the jobs the model was trained on; any other job has none and is ranked without it. The server computes the
  semantic score itself from embeddings it holds in memory, so the feed never uploads job embeddings here.
  `/recommend` and `/recommend/batch` still take embeddings and compute both halves.
- `/recommend`'s collaborative score is `null`, with a weight of 0, for any user/job pair the NCF
  model wasn't trained on (`ml/weights/` missing, or an unseen id): the semantic score then stands
  alone. Preference fit is added by the server, not here.
- `scripts/train_ncf.py` needs `seed/users.json` and `seed/interactions.json`, which are not in the repo.
- `/skill-gap` compares each required skill's own embedding against the user's declared
  skill embeddings (see the comment in `app/routers/skill_gap.py` for why, instead of
  literal dimension-subtraction on the raw 384-dim vectors).
- This service does not talk to Postgres or Redis directly — Express owns all
  persistence and passes whatever text/ids are needed in the request body.
