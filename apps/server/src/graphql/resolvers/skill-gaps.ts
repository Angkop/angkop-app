import { createHash } from 'node:crypto'
import type { Course, SkillGap, SkillGapExplanation, SkillGapJob, SkillGapResponse } from '@angkop/shared'
import { withAiUse } from '../../lib/ai-use'
import { prisma } from '../../lib/prisma'
import { skillGap as skillGapRequest, skillGapInsight as requestSkillGapInsight } from '../../lib/ml-client'
import { getOrSetSkillGaps } from '../../lib/redis'
import { matchCoursesForSkills, mergeCourses } from '../../lib/course-match'
import { logger } from '../../lib/logger'
import { withMlRetry } from './helpers'

// The skill gap report for one user: the ML service's gaps, each with the saved jobs that need
// it and its courses. Cached in Redis until a saved job or a skill changes.
export function getSkillGapReport(userId: string): Promise<SkillGapResponse> {
  // Everything inside this closure only runs on a cache miss - a genuine recompute after
  // a saved job or a skill actually changed (see invalidateSkillGapsForUser call sites).
  // A cache hit must stay a single Redis round trip with no Postgres reads at all, or the
  // frontend's "is this a real recompute" timing heuristic (RECOMPUTE_REVEAL_DELAY_MS)
  // sees a slow response even when nothing changed.
  return getOrSetSkillGaps(userId, async () => {
    const [savedJobs, userSkills] = await Promise.all([
      prisma.savedJob.findMany({
        where: { userId, deleted: false, job: { deleted: false } },
        include: { job: { select: { id: true, title: true, company: true, requiredSkills: true } } },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.userSkill.findMany({
        where: { userId, deleted: false, skill: { deleted: false } },
        include: { skill: true }
      })
    ])

    const jobRequiredSkills = Array.from(new Set(savedJobs.flatMap((savedJob) => savedJob.job.requiredSkills)))

    if (jobRequiredSkills.length === 0) {
      return { missingSkills: [] }
    }

    const fromMl = await skillGapRequest({
      userSkills: userSkills.map((userSkill) => userSkill.skill.name),
      jobRequiredSkills
    })

    // Courses from the ingested catalogs (closest by embedding) go first; the ML service's own
    // suggestions (curated list, YouTube, search link) fill the rest, so every gap still has a
    // link even when no ingested course is close enough or the catalog can't be read.
    const courseMatches = await matchCoursesForSkills(fromMl.missingSkills.map((gap) => gap.skill)).catch(
      (error: unknown) => {
        logger.warn({ error }, 'Failed to match ingested courses to skill gaps')
        return new Map<string, Course[]>()
      }
    )
    // Which saved jobs need each skill, newest saved first (savedJobs is already in that order).
    const jobsBySkill = new Map<string, SkillGapJob[]>()
    for (const savedJob of savedJobs) {
      const job: SkillGapJob = { id: savedJob.job.id, title: savedJob.job.title, company: savedJob.job.company }
      for (const skill of new Set(savedJob.job.requiredSkills)) {
        const jobs = jobsBySkill.get(skill)
        if (jobs) jobs.push(job)
        else jobsBySkill.set(skill, [job])
      }
    }

    const computed = {
      missingSkills: fromMl.missingSkills.map(
        (gap): SkillGap => ({
          ...gap,
          closestUserSkill: gap.closestUserSkill ?? null,
          jobs: jobsBySkill.get(gap.skill) ?? [],
          courses: mergeCourses(courseMatches.get(gap.skill) ?? [], gap.courses)
        })
      )
    }

    if (computed.missingSkills.length > 0) {
      // One create() per missing skill in parallel used to mean N round trips to
      // Postgres on every cache-miss recompute - createMany sends every row in a
      // single statement regardless of how many missing skills come back.
      const data: {
        userId: string
        jobId: string
        skill: string
        confidence: number
        courses: Course[]
      }[] = []
      for (const gap of computed.missingSkills) {
        // One row per saved job that needs the skill, so removing one job keeps the others' history.
        for (const job of gap.jobs) {
          data.push({ userId, jobId: job.id, skill: gap.skill, confidence: gap.confidence, courses: gap.courses })
        }
      }
      // skipDuplicates backed by SkillGapRecord's @@unique([userId, jobId, skill]) -
      // a recompute after a cache miss shouldn't pile up repeat rows for a skill that
      // was already recorded against this saved job.
      await prisma.skillGapRecord
        .createMany({ data, skipDuplicates: true })
        .catch((error) => logger.warn({ error }, 'Failed to persist skill gap records'))
    }

    return computed
  })
}

// The number of courses Gemini is told about, and that the fingerprint covers: the ones on the card.
const INSIGHT_COURSE_COUNT = 3

// Fingerprints what an explanation is written from, so a stored one is only shown while the
// gap still looks the same: the same saved jobs, the same closest skill and the same courses.
function insightInputKey(gap: SkillGap): string {
  const input = JSON.stringify({
    closestUserSkill: gap.closestUserSkill,
    jobIds: gap.jobs.map((job) => job.id).sort(),
    courseUrls: gap.courses.slice(0, INSIGHT_COURSE_COUNT).map((course) => course.url)
  })
  return createHash('sha256').update(input).digest('hex')
}

const EXPLANATION_SELECT = { skill: true, inputKey: true, whyItMatters: true, headStart: true, firstStep: true } as const

function toExplanation(row: SkillGapExplanation): SkillGapExplanation {
  return { skill: row.skill, whyItMatters: row.whyItMatters, headStart: row.headStart, firstStep: row.firstStep }
}

// The stored explanations for these skills that still match the report. Never calls Gemini.
export async function getStoredSkillGapExplanations(userId: string, skills: string[]): Promise<SkillGapExplanation[]> {
  if (skills.length === 0) return []

  const [report, rows] = await Promise.all([
    getSkillGapReport(userId),
    prisma.skillGapInsight.findMany({
      where: { userId, deleted: false, skill: { in: skills } },
      select: EXPLANATION_SELECT
    })
  ])
  const keyBySkill = new Map(report.missingSkills.map((gap) => [gap.skill, insightInputKey(gap)]))

  const explanations: SkillGapExplanation[] = []
  for (const row of rows) {
    if (keyBySkill.get(row.skill) !== row.inputKey) continue
    explanations.push(toExplanation(row))
  }
  return explanations
}

async function generateSkillGapExplanation(userId: string, skill: string): Promise<SkillGapExplanation> {
  const [report, existing, profile] = await Promise.all([
    getSkillGapReport(userId),
    prisma.skillGapInsight.findFirst({ where: { userId, skill, deleted: false }, select: EXPLANATION_SELECT }),
    prisma.userProfile.findFirst({ where: { userId, deleted: false }, select: { skillsText: true } })
  ])
  const gap = report.missingSkills.find((candidate) => candidate.skill === skill)
  if (!gap) throw new Error(`${skill} is no longer in your skill gap report`)

  const inputKey = insightInputKey(gap)
  // Still written for the gap on screen, so there is nothing to pay Gemini for.
  if (existing && existing.inputKey === inputKey) return toExplanation(existing)

  const insight = await withAiUse(userId, () =>
    withMlRetry(() =>
      requestSkillGapInsight({
        skill: gap.skill,
        closestUserSkill: gap.closestUserSkill,
        jobs: gap.jobs.map((job) => ({ title: job.title, company: job.company })),
        courses: gap.courses.slice(0, INSIGHT_COURSE_COUNT).map((course) => ({ title: course.title, provider: course.provider })),
        userSkillsText: profile?.skillsText ?? ''
      })
    )
  )
  const text = { whyItMatters: insight.whyItMatters, headStart: insight.headStart, firstStep: insight.firstStep }

  await prisma.skillGapInsight
    .upsert({
      where: { userId_skill: { userId, skill } },
      update: { inputKey, ...text, deleted: false },
      create: { userId, skill, inputKey, ...text }
    })
    .catch((error: unknown) => logger.warn({ error }, 'Failed to persist skill gap insight'))

  return { skill, ...text }
}

const inFlightExplanations = new Map<string, Promise<SkillGapExplanation>>()

// The only path to Gemini for skill gap explanations. Concurrent presses for one skill share one request.
export function explainSkillGap(userId: string, skill: string): Promise<SkillGapExplanation> {
  const key = `${userId}:${skill}`
  let pending = inFlightExplanations.get(key)
  if (!pending) {
    pending = generateSkillGapExplanation(userId, skill).finally(() => inFlightExplanations.delete(key))
    inFlightExplanations.set(key, pending)
  }
  return pending
}
