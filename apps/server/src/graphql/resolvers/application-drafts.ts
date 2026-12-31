import type { ApplicationDraft, ApplicationDraftContent } from '@angkop/shared'
import { withAiUse } from '../../lib/ai-use'
import { logger } from '../../lib/logger'
import { prisma } from '../../lib/prisma'
import { applicationDraft as requestApplicationDraft } from '../../lib/ml-client'
import { SAVED_JOB_JOB_SELECT } from './constants'
import { getJobMatchBreakdown, withMlRetry } from './helpers'

const MAX_COVER_LETTER_LENGTH = 20_000

type DraftRow = {
  jobId: string
  coverLetter: string
  updatedAt: Date
}

function serializeDraft(row: DraftRow): ApplicationDraft {
  return {
    jobId: row.jobId,
    coverLetter: row.coverLetter,
    updatedAt: row.updatedAt.toISOString()
  }
}

// Only for a job the user has saved: drafting is part of tracking an application.
async function findSavedJobOrThrow(userId: string, jobId: string) {
  const savedJob = await prisma.savedJob.findFirst({
    where: { userId, jobId, deleted: false, job: { deleted: false } },
    include: { job: { select: SAVED_JOB_JOB_SELECT } }
  })
  if (!savedJob) throw new Error('Save this job to your applications before drafting a cover letter.')
  return savedJob
}

function cleanCoverLetter(value: string): string {
  const coverLetter = value.trim()
  if (!coverLetter) throw new Error('Add your cover letter.')
  if (coverLetter.length > MAX_COVER_LETTER_LENGTH) {
    throw new Error('The cover letter is too long. Shorten it and try again.')
  }
  return coverLetter
}

// The stored draft, or null. Never calls Gemini.
export async function getApplicationDraft(userId: string, jobId: string): Promise<ApplicationDraft | null> {
  const row = await prisma.applicationDraft.findFirst({
    where: { userId, jobId, deleted: false, job: { deleted: false } }
  })
  return row ? serializeDraft(row) : null
}

const inFlightDrafts = new Map<string, Promise<ApplicationDraft>>()

async function generateDraft(userId: string, jobId: string): Promise<ApplicationDraft> {
  const [savedJob, breakdown, profile, user] = await Promise.all([
    findSavedJobOrThrow(userId, jobId),
    getJobMatchBreakdown(userId, jobId),
    prisma.userProfile.findFirst({ where: { userId, deleted: false }, select: { skillsText: true } }),
    prisma.user.findFirstOrThrow({ where: { id: userId, deleted: false }, select: { name: true } })
  ])
  const job = savedJob.job

  const content = await withAiUse(userId, () =>
    withMlRetry(() =>
      requestApplicationDraft({
        jobTitle: job.title,
        jobCompany: job.company,
        jobDescription: job.description,
        jobRequiredSkills: job.requiredSkills,
        matchingSkills: breakdown.matchingSkills,
        missingSkills: breakdown.missingSkills,
        userName: user.name,
        userSkillsText: profile?.skillsText ?? ''
      })
    ).catch((error: unknown) => {
      // The ML service's own error names internal routes and status codes, so it stays in the log.
      logger.error({ error, userId, jobId }, 'Cover letter draft failed')
      throw new Error('Cover letters are not available right now. Try again later.')
    })
  )

  // A new draft replaces the old one. subject and emailBody are required columns left over from
  // when Angkop also drafted an email; nothing reads them.
  const row = await prisma.applicationDraft.upsert({
    where: { userId_jobId: { userId, jobId } },
    update: { coverLetter: content.coverLetter, deleted: false },
    create: { userId, jobId, subject: '', emailBody: '', coverLetter: content.coverLetter }
  })
  return serializeDraft(row)
}

// The only path to Gemini for drafts. Concurrent presses for one job share one request.
export function generateApplicationDraft(userId: string, jobId: string): Promise<ApplicationDraft> {
  const key = `${userId}:${jobId}`
  let pending = inFlightDrafts.get(key)
  if (!pending) {
    pending = generateDraft(userId, jobId).finally(() => inFlightDrafts.delete(key))
    inFlightDrafts.set(key, pending)
  }
  return pending
}

// Keeps the user's edits.
export async function saveApplicationDraft(
  userId: string,
  jobId: string,
  input: ApplicationDraftContent
): Promise<ApplicationDraft> {
  await findSavedJobOrThrow(userId, jobId)
  const existing = await prisma.applicationDraft.findFirst({ where: { userId, jobId, deleted: false } })
  if (!existing) throw new Error('Draft a cover letter for this job first.')

  const row = await prisma.applicationDraft.update({
    where: { id: existing.id },
    data: { coverLetter: cleanCoverLetter(input.coverLetter) }
  })
  return serializeDraft(row)
}
