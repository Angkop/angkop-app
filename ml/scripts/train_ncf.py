"""Trains the NCF model on real activity and decides whether it is good enough to use.

Run by .github/workflows/retrain-ncf.yml, or by hand from the ml/ directory with the venv active:
    python scripts/train_ncf.py --data activity.json --out trained/

--data is what `pnpm ncf:export` (apps/server) writes. --out gets report.json, and also ncf.pt and
id_mappings.json when the model should be published. Only counts and averages are printed, never an
id: the workflow's logs are public.
"""

import argparse
import json
import math
import random
import statistics
import sys
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path

import torch
from torch import nn, optim

sys.path.append(str(Path(__file__).resolve().parent.parent))

from app.models.ncf import NeuMF  # noqa: E402

# The blend's constants are the server's (COLLABORATIVE_WEIGHT_* in packages/shared/src/index.ts).
COLLABORATIVE_WEIGHT_FLOOR = 0.1
COLLABORATIVE_WEIGHT_CEILING = 0.6
COLLABORATIVE_WEIGHT_STEP_PER_INTERACTION = 0.05

EMBEDDING_DIM = 8
MLP_LAYER_SIZES = (16, 8)
EPOCHS = 300
LEARNING_RATE = 0.01
NEGATIVE_SAMPLES_PER_POSITIVE = 1

# Below these there is no pattern between people to learn, so nothing is trained.
MIN_USERS = 10
MIN_PAIRS = 100
MIN_JOBS_SHARED_BY_USERS = 10

# The quality check: each user's latest saved or applied job is hidden, and has to be ranked among
# this many jobs they never touched.
MIN_TEST_USERS = 10
MIN_JOBS_PER_TEST_USER = 3
SAMPLED_JOBS = 99
TOP_K = 10
# Repeated with different random starts, so one lucky run can't get a model published.
EVALUATION_SEEDS = (1, 2, 3, 4, 5)
# How much better the ranking has to be (NDCG@10), on average and beyond what luck explains: the gain
# minus this many standard errors must still be above zero (1.64 = 95% sure).
MIN_NDCG_GAIN = 0.01
CONFIDENCE_STANDARD_ERRORS = 1.64

SAVE_WEIGHT = 3


@dataclass
class Pair:
    weight: float
    at: float
    events: int


Activity = dict[str, dict[str, Pair]]


def normalize_weight(weight: float) -> float:
    # Interaction weights: apply=5, save=3, view=1, dismiss=-2 -> squash to a [0, 1] label
    return max(0.0, min(1.0, (weight + 2) / 7))


def collect_activity(interactions: list[dict]) -> Activity:
    """One entry per user and job. Viewing, saving and applying to the same job is one opinion: the
    strongest signal, unless the last thing the user did was dismiss it."""
    activity: Activity = defaultdict(dict)
    for event in sorted(interactions, key=lambda e: e["at"]):
        jobs = activity[event["userId"]]
        weight = event["weight"]
        previous = jobs.get(event["jobId"])
        if previous is None:
            jobs[event["jobId"]] = Pair(weight, event["at"], 1)
        else:
            previous.weight = weight if weight < 0 else max(previous.weight, weight)
            previous.at = event["at"]
            previous.events += 1
    return dict(activity)


def train(activity: Activity, seed: int) -> tuple[NeuMF, dict[str, int], dict[str, int]]:
    # Only jobs somebody acted on. Any other job would get a score the model never learned.
    user_index = {user: i for i, user in enumerate(sorted(activity))}
    item_index = {job: i for i, job in enumerate(sorted({job for jobs in activity.values() for job in jobs}))}
    rng = random.Random(seed)
    torch.manual_seed(seed)

    samples: list[tuple[int, int, float]] = []
    for user, jobs in sorted(activity.items()):
        samples += [(user_index[user], item_index[job], normalize_weight(pair.weight)) for job, pair in sorted(jobs.items())]
        untouched = [index for job, index in item_index.items() if job not in jobs]
        count = min(len(untouched), len(jobs) * NEGATIVE_SAMPLES_PER_POSITIVE)
        samples += [(user_index[user], index, 0.0) for index in rng.sample(untouched, count)]

    users = torch.tensor([s[0] for s in samples])
    items = torch.tensor([s[1] for s in samples])
    labels = torch.tensor([s[2] for s in samples], dtype=torch.float32)

    model = NeuMF(len(user_index), len(item_index), EMBEDDING_DIM, MLP_LAYER_SIZES)
    optimizer = optim.Adam(model.parameters(), lr=LEARNING_RATE)
    loss_fn = nn.BCELoss()
    model.train()
    for _ in range(EPOCHS):
        optimizer.zero_grad()
        loss = loss_fn(model(users, items), labels)
        loss.backward()
        optimizer.step()
    model.eval()
    return model, user_index, item_index


def blend(semantic: float, collaborative: float | None, interaction_count: int) -> float:
    """blendHybridScore in packages/shared, without preference fit, which is the same for both sides
    of the comparison."""
    if collaborative is None:
        return semantic
    weight = min(
        COLLABORATIVE_WEIGHT_FLOOR + COLLABORATIVE_WEIGHT_STEP_PER_INTERACTION * interaction_count,
        COLLABORATIVE_WEIGHT_CEILING,
    )
    return weight * collaborative + (1 - weight) * semantic


def rank_of_first(scores: list[float]) -> int:
    """Where the first job ends up, 0 being the top. Ties count against it."""
    return sum(1 for score in scores[1:] if score >= scores[0])


def ndcg(rank: int) -> float:
    return 1 / math.log2(rank + 2) if rank < TOP_K else 0.0


def ranking_quality(ranks: dict[str, list[int]]) -> dict[str, float]:
    everyone = [rank for user_ranks in ranks.values() for rank in user_ranks]
    return {
        "hitRate": sum(rank < TOP_K for rank in everyone) / len(everyone),
        "ndcg": sum(map(ndcg, everyone)) / len(everyone),
    }


def is_clearly_better(ranks: dict[str, list[int]], baseline: dict[str, list[int]]) -> bool:
    # Compared per user: the repeated runs of one user aren't independent of each other.
    gains = [statistics.mean(map(ndcg, ranks[user])) - statistics.mean(map(ndcg, baseline[user])) for user in ranks]
    gain = statistics.mean(gains)
    standard_error = statistics.stdev(gains) / math.sqrt(len(gains))
    return gain >= MIN_NDCG_GAIN and gain - CONFIDENCE_STANDARD_ERRORS * standard_error > 0


def evaluate(activity: Activity, semantic: dict[str, dict[str, float]]) -> dict | None:
    """Hides one job per user, trains on the rest, and ranks the hidden job the way production would:
    among all kinds of live jobs, including ones the model has never seen. None if too few users can
    be tested.

    Beating semantic matching isn't enough. A model that only learned which jobs get clicked at all
    does that too, without knowing anything about the person. So each user is also ranked with a
    random other user's collaborative scores, and their own have to do better."""
    held_out: dict[str, str] = {}
    for user, jobs in activity.items():
        liked = [job for job, pair in jobs.items() if pair.weight >= SAVE_WEIGHT and job in semantic.get(user, {})]
        if len(jobs) >= MIN_JOBS_PER_TEST_USER and liked:
            held_out[user] = max(liked, key=lambda job: jobs[job].at)
    if len(held_out) < MIN_TEST_USERS:
        return None

    training = {
        user: {job: pair for job, pair in jobs.items() if job != held_out.get(user)} for user, jobs in activity.items()
    }
    semantic_ranks: dict[str, list[int]] = defaultdict(list)
    hybrid_ranks: dict[str, list[int]] = defaultdict(list)
    other_user_ranks: dict[str, list[int]] = defaultdict(list)
    for seed in EVALUATION_SEEDS:
        model, user_index, item_index = train(training, seed)
        rng = random.Random(seed)
        for user, hidden_job in sorted(held_out.items()):
            untouched = sorted(job for job in semantic[user] if job not in activity[user])
            candidates = [hidden_job] + rng.sample(untouched, min(SAMPLED_JOBS, len(untouched)))
            known = [job for job in candidates if job in item_index]
            meaning = [semantic[user][job] for job in candidates]
            count = sum(pair.events for pair in training[user].values())

            def rank_with_scores_of(scored_user: str) -> int:
                collaborative: dict[str, float] = {}
                if known:
                    with torch.no_grad():
                        predicted = model(
                            torch.tensor([user_index[scored_user]] * len(known)),
                            torch.tensor([item_index[job] for job in known]),
                        )
                    collaborative = dict(zip(known, predicted.tolist()))
                return rank_of_first([blend(s, collaborative.get(job), count) for s, job in zip(meaning, candidates)])

            semantic_ranks[user].append(rank_of_first(meaning))
            hybrid_ranks[user].append(rank_with_scores_of(user))
            other_user_ranks[user].append(rank_with_scores_of(rng.choice([u for u in sorted(user_index) if u != user])))

    return {
        "testUsers": len(held_out),
        "semanticOnly": ranking_quality(semantic_ranks),
        "withNcf": ranking_quality(hybrid_ranks),
        "withAnotherUsersNcf": ranking_quality(other_user_ranks),
        "beatsSemantic": is_clearly_better(hybrid_ranks, semantic_ranks),
        "isPersonal": is_clearly_better(hybrid_ranks, other_user_ranks),
    }


def decide(activity: Activity, semantic: dict[str, dict[str, float]]) -> dict:
    users_per_job: dict[str, int] = defaultdict(int)
    for jobs in activity.values():
        for job in jobs:
            users_per_job[job] += 1
    counts = {
        "users": len(activity),
        "jobs": len(users_per_job),
        "pairs": sum(len(jobs) for jobs in activity.values()),
        "sharedJobs": sum(1 for users in users_per_job.values() if users > 1),
    }
    if (
        counts["users"] < MIN_USERS
        or counts["pairs"] < MIN_PAIRS
        or counts["sharedJobs"] < MIN_JOBS_SHARED_BY_USERS
    ):
        needed = f"{MIN_USERS} users, {MIN_PAIRS} user-job pairs and {MIN_JOBS_SHARED_BY_USERS} jobs used by 2+ people"
        return {"publish": False, "reason": f"not enough activity yet (needs {needed})", "counts": counts}

    quality = evaluate(activity, semantic)
    if quality is None:
        reason = f"fewer than {MIN_TEST_USERS} users have enough saved or applied jobs to test on"
        return {"publish": False, "reason": reason, "counts": counts}
    better = (
        quality["beatsSemantic"]
        and quality["isPersonal"]
        and quality["withNcf"]["hitRate"] >= quality["semanticOnly"]["hitRate"]
    )
    if better:
        reason = "ranks better than semantic matching alone"
    elif quality["beatsSemantic"] and not quality["isPersonal"]:
        reason = "only learned which jobs are popular, not what each user likes"
    else:
        reason = "does not clearly rank better than semantic matching alone"
    return {"publish": better, "reason": reason, "counts": counts, "quality": quality}


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()

    data = json.loads(args.data.read_text())
    activity = collect_activity(data["interactions"])
    semantic = {user: dict(zip(data["jobIds"], scores)) for user, scores in data["semanticScores"].items()}
    report = decide(activity, semantic)

    args.out.mkdir(parents=True, exist_ok=True)
    if report["publish"]:
        # The model that is used learns from everything, including the jobs hidden for the check.
        model, user_index, item_index = train(activity, EVALUATION_SEEDS[0])
        torch.save(model.state_dict(), args.out / "ncf.pt")
        mappings = {
            "userIndex": user_index,
            "itemIndex": item_index,
            "numUsers": len(user_index),
            "numItems": len(item_index),
            "embeddingDim": EMBEDDING_DIM,
            "mlpLayerSizes": list(MLP_LAYER_SIZES),
        }
        (args.out / "id_mappings.json").write_text(json.dumps(mappings))
    (args.out / "report.json").write_text(json.dumps(report, indent=2))
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
