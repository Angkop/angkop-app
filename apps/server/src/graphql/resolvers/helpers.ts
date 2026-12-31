import {
  SKILL_LEVEL_LABELS,
  type JobMatch,
  type JobMatchBreakdown,
  type MatchExplanation,
  type SkillLevel
} from '@angkop/shared'
import { withAiUse } from '../../lib/ai-use'
import { prisma } from '../../lib/prisma'
import { getJobCatalog } from '../../lib/job-catalog'
import { JOB_FACTS_SELECT } from '../../lib/preference-fit'
import { scoreJobs, type ScorableJob } from '../../lib/score-job'
import { getOrSetSkillMatches } from '../../lib/redis'
import { MlServiceError, matchInsight as requestMatchInsight, skillMatch } from '../../lib/ml-client'
import { logger } from '../../lib/logger'
import type {
  CertificationInput,
  EducationInput,
  LanguageInput,
  ProjectInput,
  SavedJobWithJob,
  UserPreferenceInput,
  WorkExperienceInput
} from './types'

export function serializeSavedJob(savedJob: SavedJobWithJob, hybridScore = 0) {
  return {
    id: savedJob.id,
    job: savedJob.job,
    status: savedJob.status,
    tags: savedJob.tags,
    interviewDate: savedJob.interviewDate ? savedJob.interviewDate.toISOString() : null,
    createdAt: savedJob.createdAt.toISOString(),
    updatedAt: savedJob.updatedAt.toISOString(),
    hybridScore
  }
}

// "React (Advanced, 3 years)", or just the name when nothing else is filled in.
function describeSkill(skill: { name: string; level?: SkillLevel | null; years?: number | null }): string {
  const details: string[] = []
  if (skill.level) details.push(SKILL_LEVEL_LABELS[skill.level])
  if (skill.years) details.push(`${skill.years} ${skill.years === 1 ? 'year' : 'years'}`)
  return details.length > 0 ? `${skill.name} (${details.join(', ')})` : skill.name
}

// The text a profile is embedded from. Sentence-BERT reads only about the first 200 words, so what
// describes the job the user wants comes first and the long free text comes later.
export function buildSkillsText(input: {
  headline?: string | null
  about?: string | null
  careerLevel?: string | null
  skills: { name: string; level?: SkillLevel | null; years?: number | null }[]
  education: Pick<EducationInput, 'school' | 'degree' | 'fieldOfStudy'>[]
  experience: Pick<WorkExperienceInput, 'title' | 'company' | 'description'>[]
  certifications: Pick<CertificationInput, 'name' | 'issuer'>[]
  projects: Pick<ProjectInput, 'name' | 'description' | 'technologies'>[]
  languages: Pick<LanguageInput, 'language'>[]
  preferences: Pick<UserPreferenceInput, 'desiredRoles' | 'preferredIndustries'>
}): string {
  const parts: string[] = []
  if (input.headline) parts.push(input.headline)
  if (input.preferences.desiredRoles.length > 0) {
    parts.push(`Looking for: ${input.preferences.desiredRoles.join(', ')}`)
  }
  if (input.preferences.preferredIndustries.length > 0) {
    parts.push(`Interested in: ${input.preferences.preferredIndustries.join(', ')}`)
  }
  if (input.careerLevel) parts.push(input.careerLevel.replace(/_/g, ' ').toLowerCase())
  if (input.skills.length > 0) parts.push(`Skills: ${input.skills.map(describeSkill).join(', ')}`)
  if (input.about) parts.push(input.about)
  for (const experience of input.experience) {
    parts.push(
      `${experience.title} at ${experience.company}` +
        (experience.description ? ` — ${experience.description}` : '')
    )
  }
  for (const project of input.projects) {
    parts.push(
      `${project.name}: ${project.description}` +
        (project.technologies.length > 0 ? ` (${project.technologies.join(', ')})` : '')
    )
  }
  for (const education of input.education) {
    const degreeField = [education.degree, education.fieldOfStudy].filter(Boolean).join(' in ')
    parts.push(degreeField ? `${degreeField} from ${education.school}` : education.school)
  }
  for (const certification of input.certifications) {
    parts.push(`${certification.name} (${certification.issuer})`)
  }
  if (input.languages.length > 0) {
    parts.push(`Languages: ${input.languages.map((language) => language.language).join(', ')}`)
  }
  return parts.join('. ')
}

export async function loadProfileForMe(userId: string) {
  const [profile, userSkills] = await Promise.all([
    prisma.userProfile.findFirst({
      where: { userId, deleted: false },
      include: {
        education: { where: { deleted: false } },
        experience: { where: { deleted: false } },
        certifications: { where: { deleted: false } },
        projects: { where: { deleted: false } },
        languages: { where: { deleted: false } },
        preferences: true
      }
    }),
    prisma.userSkill.findMany({
      where: { userId, deleted: false },
      include: { skill: true }
    })
  ])

  if (!profile) return null

  return {
    id: profile.id,
    headline: profile.headline,
    about: profile.about,
    skills: userSkills.map((userSkill) => ({
      name: userSkill.skill.name,
      category: userSkill.skill.category,
      level: userSkill.level,
      years: userSkill.years
    })),
    skillsText: profile.skillsText,
    careerLevel: profile.careerLevel,
    location: profile.location,
    resumeFileName: profile.resumeFileName,
    education: profile.education,
    experience: profile.experience.map((experience) => ({
      ...experience,
      startDate: experience.startDate.toISOString(),
      endDate: experience.endDate ? experience.endDate.toISOString() : null
    })),
    certifications: profile.certifications.map((certification) => ({
      ...certification,
      issueDate: certification.issueDate ? certification.issueDate.toISOString() : null,
      expirationDate: certification.expirationDate ? certification.expirationDate.toISOString() : null
    })),
    projects: profile.projects.map((project) => ({
      ...project,
      startDate: project.startDate ? project.startDate.toISOString() : null,
      endDate: project.endDate ? project.endDate.toISOString() : null
    })),
    languages: profile.languages,
    preferences: profile.preferences
      ? {
          desiredRoles: profile.preferences.desiredRoles,
          preferredLocations: profile.preferences.preferredLocations,
          preferredJobTypes: profile.preferences.preferredJobTypes,
          preferredIndustries: profile.preferences.preferredIndustries,
          workSetup: profile.preferences.workSetup,
          minimumSalary: profile.preferences.minimumSalary,
          maximumSalary: profile.preferences.maximumSalary,
          willingToRelocate: profile.preferences.willingToRelocate,
          willingToRemote: profile.preferences.willingToRemote
        }
      : null
  }
}

// The fields jobMatches needs to rank, filter (search/skill) and paginate every job - the
// description and embedding stay out of it, and the page's full rows are loaded afterwards
// by hydrateJobMatches.
export type ScoredJob = {
  id: string
  title: string
  company: string
  requiredSkills: string[]
  semanticScore: number
  collaborativeScore: number | null
  hybridScore: number
  scoreWithoutPreferences: number
}

// Every non-hidden job with its score, best match first. Saved and dismissed jobs are
// excluded before scoring so they're never scored (or cached) for nothing.
export async function computeScoredJobs(userId: string): Promise<ScoredJob[]> {
  const [jobs, savedJobs, dismissedInteractions, interactionCount] = await Promise.all([
    getJobCatalog(),
    prisma.savedJob.findMany({ where: { userId, deleted: false }, select: { jobId: true } }),
    prisma.interaction.findMany({
      where: { userId, deleted: false, eventType: 'dismiss' },
      select: { jobId: true }
    }),
    // The blend weight scoreJobs applies to the cached scores; fetched here so it overlaps
    // the catalog query instead of adding a round trip after it.
    prisma.interaction.count({ where: { userId, deleted: false } })
  ])

  // Saved jobs move to the Applications page and dismissed jobs are a negative signal —
  // neither belongs in the browse list anymore, otherwise Save/Dismiss appear to do nothing.
  const hiddenJobIds = new Set([
    ...savedJobs.map((savedJob) => savedJob.jobId),
    ...dismissedInteractions.map((interaction) => interaction.jobId)
  ])
  const visibleJobs = jobs.filter((job) => !hiddenJobIds.has(job.id))

  const scoresByJobId = await scoreJobs(userId, visibleJobs, interactionCount)

  const scoredJobs: ScoredJob[] = []
  for (const job of visibleJobs) {
    const scores = scoresByJobId.get(job.id)
    if (!scores) continue
    scoredJobs.push({
      id: job.id,
      title: job.title,
      company: job.company,
      requiredSkills: job.requiredSkills,
      semanticScore: scores.semanticScore,
      collaborativeScore: scores.collaborativeScore,
      hybridScore: scores.hybridScore,
      scoreWithoutPreferences: scores.scoreWithoutPreferences
    })
  }

  return scoredJobs.sort((a, b) => b.hybridScore - a.hybridScore)
}

// Which of each job's required skills the user has, judged by meaning. The one definition used by
// the matches list, the match page and the application dialog.
async function loadSkillMatches(userId: string, jobs: { id: string; requiredSkills: string[] }[]) {
  return getOrSetSkillMatches(userId, jobs, async (requiredSkills) => {
    const userSkills = await prisma.userSkill.findMany({
      where: { userId, deleted: false, skill: { deleted: false } },
      select: { skill: { select: { name: true } } }
    })
    return skillMatch({
      userSkills: userSkills.map((userSkill) => userSkill.skill.name),
      jobRequiredSkills: requiredSkills
    })
  })
}

// missingSkillCount is a function so graphql-js only runs it when a query selects the field.
type ResolvableJobMatch = Omit<JobMatch, 'missingSkillCount'> & { missingSkillCount: () => Promise<number> }

// Loads the full job rows for just the page being returned, in the page's own order -
// the one place jobMatches reads descriptions and URLs, for ~15 jobs instead of the catalog.
export async function hydrateJobMatches(userId: string, scoredJobs: ScoredJob[]): Promise<ResolvableJobMatch[]> {
  if (scoredJobs.length === 0) return []

  const jobs = await prisma.job.findMany({
    where: { id: { in: scoredJobs.map((scoredJob) => scoredJob.id) }, deleted: false },
    select: {
      id: true,
      platformJobId: true,
      platform: true,
      title: true,
      company: true,
      description: true,
      requiredSkills: true,
      url: true,
      sourceName: true
    }
  })
  const jobsById = new Map(jobs.map((job) => [job.id, job]))

  // Loaded once for the page, and only if a query selects missingSkillCount.
  let skillMatches: ReturnType<typeof loadSkillMatches> | null = null
  const getSkillMatches = () => (skillMatches ??= loadSkillMatches(userId, jobs))

  const matches: ResolvableJobMatch[] = []
  for (const scoredJob of scoredJobs) {
    const job = jobsById.get(scoredJob.id)
    if (!job) continue
    matches.push({
      job,
      semanticScore: scoredJob.semanticScore,
      collaborativeScore: scoredJob.collaborativeScore,
      hybridScore: scoredJob.hybridScore,
      missingSkillCount: async () => (await getSkillMatches()).get(job.id)?.missingSkills.length ?? 0
    } as ResolvableJobMatch)
  }
  return matches
}

// Scores only the given jobs (e.g. a user's saved jobs) instead of every ingested job like
// computeScoredJobs — cheap even though scores are cached, since saved-job lists are small
// and this runs on every Applications page load. The caller already filtered out deleted jobs,
// and passes the user's interaction count (see scoreJobs for why it isn't fetched in here).
export async function computeHybridScoresByJobId(
  userId: string,
  jobs: ScorableJob[],
  interactionCount: number
): Promise<Map<string, number>> {
  const scoresByJobId = await scoreJobs(userId, jobs, interactionCount)

  return new Map(Array.from(scoresByJobId, ([jobId, scores]) => [jobId, scores.hybridScore]))
}

// Every number and skill list shown for one match, computed without Gemini. Scored through the
// same path as the matches list, with the live interaction count, so the two agree.
export async function getJobMatchBreakdown(userId: string, jobId: string): Promise<JobMatchBreakdown> {
  const [job, interactionCount] = await Promise.all([
    prisma.job.findFirstOrThrow({ where: { id: jobId, deleted: false }, select: { id: true, requiredSkills: true, ...JOB_FACTS_SELECT } }),
    prisma.interaction.count({ where: { userId, deleted: false } })
  ])

  const [scoresByJobId, skillMatches] = await Promise.all([
    scoreJobs(userId, [job], interactionCount),
    loadSkillMatches(userId, [job])
  ])
  const scores = scoresByJobId.get(job.id)
  const skills = skillMatches.get(job.id)
  if (!scores || !skills) throw new Error('This job cannot be scored yet')

  return {
    semanticScore: scores.semanticScore,
    collaborativeScore: scores.collaborativeScore,
    hybridScore: scores.hybridScore,
    collaborativeWeight: scores.collaborativeWeight,
    preferenceWeight: scores.preferenceWeight,
    preferenceFit: scores.preferenceFit,
    interactionCount,
    requiredSkillsCount: job.requiredSkills.length,
    matchingSkills: skills.matchingSkills,
    missingSkills: skills.missingSkills
  }
}

const MAX_INSIGHT_RETRIES = 2

// Gemini-backed calls, so transient 429/5xx responses are worth a couple of retries rather than
// failing the dialog outright — same retry/backoff shape as the resume parser's.
export async function withMlRetry<T>(request: () => Promise<T>): Promise<T> {
  let lastError: unknown
  for (let attempt = 0; attempt <= MAX_INSIGHT_RETRIES; attempt++) {
    try {
      return await request()
    } catch (error) {
      lastError = error
      const retryable = error instanceof MlServiceError && (error.status === 429 || error.status >= 500)
      if (!retryable || attempt === MAX_INSIGHT_RETRIES) break
      const backoffMs = 500 * 2 ** attempt + Math.random() * 250
      await new Promise((resolve) => setTimeout(resolve, backoffMs))
    }
  }
  throw lastError
}

// The stored explanation, if there is one. Never calls Gemini. Rows are soft-deleted by
// completeOnboarding when the profile text they were written from changes.
export async function getStoredMatchExplanation(userId: string, jobId: string): Promise<MatchExplanation | null> {
  return prisma.matchInsight.findFirst({
    where: { userId, jobId, deleted: false, job: { deleted: false } },
    select: { hybridScore: true, skillsReason: true, activityReason: true, explanation: true }
  })
}

const inFlightExplanations = new Map<string, Promise<MatchExplanation>>()

async function generateMatchExplanation(userId: string, jobId: string): Promise<MatchExplanation> {
  const [breakdown, existing, job, profile] = await Promise.all([
    getJobMatchBreakdown(userId, jobId),
    getStoredMatchExplanation(userId, jobId),
    prisma.job.findFirstOrThrow({ where: { id: jobId, deleted: false } }),
    prisma.userProfile.findFirst({ where: { userId, deleted: false }, select: { skillsText: true } })
  ])
  // Still written for the score on screen, so there is nothing to pay Gemini for.
  if (existing && Math.round(existing.hybridScore * 100) === Math.round(breakdown.hybridScore * 100)) {
    return existing
  }

  const insight = await withAiUse(userId, () => withMlRetry(() => requestMatchInsight({
    jobTitle: job.title,
    jobCompany: job.company,
    jobDescription: job.description,
    jobRequiredSkills: job.requiredSkills,
    matchingSkills: breakdown.matchingSkills,
    missingSkills: breakdown.missingSkills,
    userSkillsText: profile?.skillsText ?? '',
    semanticScore: breakdown.semanticScore,
    collaborativeScore: breakdown.collaborativeScore,
    preferenceScore: breakdown.preferenceFit?.score ?? null,
    hybridScore: breakdown.hybridScore
  })))
  const text = {
    skillsReason: insight.skillsReason,
    activityReason: insight.activityReason,
    explanation: insight.explanation
  }
  const row = {
    semanticScore: breakdown.semanticScore,
    // The column is required. A job without a collaborative score has a collaborativeWeight of 0.
    collaborativeScore: breakdown.collaborativeScore ?? 0,
    hybridScore: breakdown.hybridScore,
    requiredSkillsCount: breakdown.requiredSkillsCount,
    interactionCount: breakdown.interactionCount,
    collaborativeWeight: breakdown.collaborativeWeight,
    matchingSkills: breakdown.matchingSkills,
    missingSkills: breakdown.missingSkills,
    ...text
  }

  await prisma.matchInsight
    .upsert({
      where: { userId_jobId: { userId, jobId: job.id } },
      update: { ...row, deleted: false },
      create: { userId, jobId: job.id, ...row }
    })
    .catch((error) => logger.warn({ error }, 'Failed to persist match insight'))

  return { hybridScore: breakdown.hybridScore, ...text }
}

// The only path to Gemini for explanations. Concurrent presses for one match share one request.
export function explainJobMatch(userId: string, jobId: string): Promise<MatchExplanation> {
  const key = `${userId}:${jobId}`
  let pending = inFlightExplanations.get(key)
  if (!pending) {
    pending = generateMatchExplanation(userId, jobId).finally(() => inFlightExplanations.delete(key))
    inFlightExplanations.set(key, pending)
  }
  return pending
}
