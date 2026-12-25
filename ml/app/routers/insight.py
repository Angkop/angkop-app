from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.config import GEMINI_API_KEY
from app.services.match_insight import MatchInsightResult, generate_match_insight
from app.services.skill_gap_insight import SkillGapInsightResult, generate_skill_gap_insight

router = APIRouter()


class MatchInsightRequest(BaseModel):
    jobTitle: str
    jobCompany: str
    jobDescription: str
    jobRequiredSkills: list[str]
    matchingSkills: list[str]
    missingSkills: list[str]
    userSkillsText: str
    semanticScore: float
    collaborativeScore: float
    hybridScore: float


@router.post("/insight/explain", response_model=MatchInsightResult)
def explain_match(request: MatchInsightRequest) -> MatchInsightResult:
    if not GEMINI_API_KEY:
        raise HTTPException(status_code=503, detail="GEMINI_API_KEY is not configured")

    return generate_match_insight(
        job_title=request.jobTitle,
        job_company=request.jobCompany,
        job_description=request.jobDescription,
        job_required_skills=request.jobRequiredSkills,
        matching_skills=request.matchingSkills,
        missing_skills=request.missingSkills,
        user_skills_text=request.userSkillsText,
        semantic_score=request.semanticScore,
        collaborative_score=request.collaborativeScore,
        hybrid_score=request.hybridScore,
    )


class SkillGapInsightJob(BaseModel):
    title: str
    company: str


class SkillGapInsightCourse(BaseModel):
    title: str
    provider: str


class SkillGapInsightRequest(BaseModel):
    skill: str
    closestUserSkill: str | None = None
    jobs: list[SkillGapInsightJob]
    courses: list[SkillGapInsightCourse]
    userSkillsText: str


@router.post("/insight/skill-gap", response_model=SkillGapInsightResult)
def explain_skill_gap(request: SkillGapInsightRequest) -> SkillGapInsightResult:
    if not GEMINI_API_KEY:
        raise HTTPException(status_code=503, detail="GEMINI_API_KEY is not configured")

    return generate_skill_gap_insight(
        skill=request.skill,
        closest_user_skill=request.closestUserSkill,
        jobs=[(job.title, job.company) for job in request.jobs],
        courses=[(course.title, course.provider) for course in request.courses],
        user_skills_text=request.userSkillsText,
    )
