from fastapi import APIRouter
from pydantic import BaseModel

from app.config import SKILL_GAP_SIMILARITY_THRESHOLD
from app.data.course_index import courses_for_skill
from app.services.skill_matcher import best_matches, best_similarities

router = APIRouter()


class SkillGapRequest(BaseModel):
    userSkills: list[str]
    jobRequiredSkills: list[str]


class Course(BaseModel):
    title: str
    provider: str
    url: str
    thumbnail: str | None = None
    description: str | None = None


class SkillGap(BaseModel):
    skill: str
    confidence: float
    # The user's own skill that came closest in meaning, or None when they have no skills.
    closestUserSkill: str | None = None
    courses: list[Course]


class SkillGapResponse(BaseModel):
    missingSkills: list[SkillGap]


@router.post("/skill-gap", response_model=SkillGapResponse)
def skill_gap(request: SkillGapRequest) -> SkillGapResponse:
    """Rather than literal top-k dimensions of (job_embedding - user_embedding) — not
    meaningful for generic, unlabeled 384-dim Sentence-BERT output — this compares each
    required skill's own embedding against the user's skill embeddings directly. Still a
    genuine vector-based comparison, just one that produces sensible results."""
    if not request.jobRequiredSkills:
        return SkillGapResponse(missingSkills=[])

    matches = best_matches(request.userSkills, request.jobRequiredSkills)

    missing: list[SkillGap] = []
    for skill, (best_similarity, closest_skill) in zip(request.jobRequiredSkills, matches):
        if best_similarity < SKILL_GAP_SIMILARITY_THRESHOLD:
            missing.append(
                SkillGap(
                    skill=skill,
                    confidence=round(1 - best_similarity, 4),
                    closestUserSkill=closest_skill,
                    courses=[Course(**course) for course in courses_for_skill(skill)],
                )
            )

    missing.sort(key=lambda gap: gap.confidence, reverse=True)
    return SkillGapResponse(missingSkills=missing)


class SkillMatchResponse(BaseModel):
    matchingSkills: list[str]
    missingSkills: list[str]


@router.post("/skill-match", response_model=SkillMatchResponse)
def skill_match(request: SkillGapRequest) -> SkillMatchResponse:
    similarities = best_similarities(request.userSkills, request.jobRequiredSkills)

    matching: list[str] = []
    missing: list[str] = []
    for skill, best_similarity in zip(request.jobRequiredSkills, similarities):
        target = missing if best_similarity < SKILL_GAP_SIMILARITY_THRESHOLD else matching
        target.append(skill)
    return SkillMatchResponse(matchingSkills=matching, missingSkills=missing)
