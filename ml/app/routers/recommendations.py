from fastapi import APIRouter
from pydantic import BaseModel

from app.config import (
    COLLABORATIVE_WEIGHT_CEILING,
    COLLABORATIVE_WEIGHT_FLOOR,
    COLLABORATIVE_WEIGHT_STEP_PER_INTERACTION,
)
from app.services.embedder import cosine_similarity
from app.services.ncf_service import predict_known_collaborative_scores

router = APIRouter()


class RecommendRequest(BaseModel):
    userId: str
    jobId: str
    userEmbedding: list[float]
    jobEmbedding: list[float]
    userInteractionCount: int


class RecommendResponse(BaseModel):
    semanticScore: float
    # None when the model has never seen this user or this job.
    collaborativeScore: float | None
    hybridScore: float
    # How much weight the collaborative score actually carries in the hybrid blend for
    # this user — exposed so the client can show it as a concrete number (e.g. in the
    # match insight dialog) rather than just the opaque hybrid result.
    collaborativeWeight: float


class RecommendBatchJob(BaseModel):
    jobId: str
    jobEmbedding: list[float]


class RecommendBatchRequest(BaseModel):
    userId: str
    userEmbedding: list[float]
    userInteractionCount: int
    jobs: list[RecommendBatchJob]


class RecommendBatchResult(RecommendResponse):
    jobId: str


class RecommendBatchResponse(BaseModel):
    results: list[RecommendBatchResult]


class CollaborativeBatchRequest(BaseModel):
    userId: str
    jobIds: list[str]


class CollaborativeBatchResponse(BaseModel):
    # Only the jobs the model knows, and only if it knows this user. Anything missing has no
    # collaborative score and is ranked without one.
    scores: dict[str, float]


def _collaborative_weight(interaction_count: int) -> float:
    weight = COLLABORATIVE_WEIGHT_FLOOR + COLLABORATIVE_WEIGHT_STEP_PER_INTERACTION * interaction_count
    return min(weight, COLLABORATIVE_WEIGHT_CEILING)


def _hybrid(
    user_embedding: list[float], job_embedding: list[float], collaborative_score: float | None, interaction_count: int
) -> tuple[float, float, float]:
    # Sentence-BERT cosine similarity is typically in [0, 1] for related text but can dip
    # slightly negative for unrelated text — clamp so the score is always a clean percentage.
    semantic_score = max(0.0, cosine_similarity(user_embedding, job_embedding))
    # No collaborative score: the semantic score stands alone, instead of being pulled toward a
    # made-up neutral value that weighs more the more someone uses the app.
    if collaborative_score is None:
        return semantic_score, 0.0, semantic_score
    collaborative_weight = _collaborative_weight(interaction_count)
    hybrid_score = collaborative_weight * collaborative_score + (1 - collaborative_weight) * semantic_score
    return semantic_score, collaborative_weight, hybrid_score


@router.post("/recommend", response_model=RecommendResponse)
def recommend(request: RecommendRequest) -> RecommendResponse:
    collaborative_score = predict_known_collaborative_scores(request.userId, [request.jobId]).get(request.jobId)
    semantic_score, collaborative_weight, hybrid_score = _hybrid(
        request.userEmbedding, request.jobEmbedding, collaborative_score, request.userInteractionCount
    )

    return RecommendResponse(
        semanticScore=semantic_score,
        collaborativeScore=collaborative_score,
        hybridScore=hybrid_score,
        collaborativeWeight=collaborative_weight,
    )


# Scores every job in one request instead of the job feed calling /recommend once per job —
# both the embeddings (job + user) and the NCF batch lookup below skip re-running any model
# inference per job, since the embeddings are already computed/stored and the NCF forward
# pass is batched into a single tensor op.
@router.post("/recommend/batch", response_model=RecommendBatchResponse)
def recommend_batch(request: RecommendBatchRequest) -> RecommendBatchResponse:
    job_ids = [job.jobId for job in request.jobs]
    collaborative_scores = predict_known_collaborative_scores(request.userId, job_ids)

    results = []
    for job in request.jobs:
        collaborative_score = collaborative_scores.get(job.jobId)
        semantic_score, collaborative_weight, hybrid_score = _hybrid(
            request.userEmbedding, job.jobEmbedding, collaborative_score, request.userInteractionCount
        )
        results.append(
            RecommendBatchResult(
                jobId=job.jobId,
                semanticScore=semantic_score,
                collaborativeScore=collaborative_score,
                hybridScore=hybrid_score,
                collaborativeWeight=collaborative_weight,
            )
        )
    return RecommendBatchResponse(results=results)


# Only the collaborative half of the score. The server already holds every job's embedding in
# memory and computes the semantic score itself, so it sends job ids here (a few kB) instead of
# every job's 384 numbers (about 17 MB for the whole catalog) - which matters most when this
# service is reached through a tunnel. Only the jobs the model knows come back.
@router.post("/collaborative/batch", response_model=CollaborativeBatchResponse)
def collaborative_batch(request: CollaborativeBatchRequest) -> CollaborativeBatchResponse:
    return CollaborativeBatchResponse(
        scores=predict_known_collaborative_scores(request.userId, request.jobIds),
    )
