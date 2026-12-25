import { INTERACTION_WEIGHTS, type ApplicationDraft, type ApplicationDraftContent } from '@angkop/shared'
import { prisma } from '../../lib/prisma'
import { applicationDraft as requestApplicationDraft } from '../../lib/ml-client'
import { GmailSendError, sendGmailMessage, verifyGmailAccessToken } from '../../lib/gmail'
import { logger } from '../../lib/logger'
import { SAVED_JOB_JOB_SELECT } from './constants'
import { getJobMatchBreakdown, serializeSavedJob, withMlRetry } from './helpers'

const MAX_SUBJECT_LENGTH = 200
const MAX_BODY_LENGTH = 20_000
// One address, nothing else: no display names, lists or line breaks.
const EMAIL_PATTERN = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/
const EMAIL_IN_TEXT_PATTERN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/

export type ApplicationDraftInput = ApplicationDraftContent & {
  recipient?: string | null
}

type DraftRow = {
  jobId: string
  subject: string
  emailBody: string
  coverLetter: string
  recipient: string | null
  status: 'DRAFT' | 'SENT'
  sentAt: Date | null
  updatedAt: Date
}

// The first address in the posting, if any, offered as a starting point in the To field. It is
// never sent to unless the user keeps it there and approves the send.
function findSuggestedRecipient(description: string): string | null {
  const match = description.match(EMAIL_IN_TEXT_PATTERN)
  return match ? match[0] : null
}

function serializeDraft(row: DraftRow, description: string): ApplicationDraft {
  return {
    jobId: row.jobId,
    subject: row.subject,
    emailBody: row.emailBody,
    coverLetter: row.coverLetter,
    recipient: row.recipient,
    suggestedRecipient: findSuggestedRecipient(description),
    status: row.status,
    sentAt: row.sentAt ? row.sentAt.toISOString() : null,
    updatedAt: row.updatedAt.toISOString()
  }
}

// Only for a job the user has saved: drafting is part of tracking an application.
async function findSavedJobOrThrow(userId: string, jobId: string) {
  const savedJob = await prisma.savedJob.findFirst({
    where: { userId, jobId, deleted: false, job: { deleted: false } },
    include: { job: { select: SAVED_JOB_JOB_SELECT } }
  })
  if (!savedJob) throw new Error('Save this job to your applications before drafting an application.')
  return savedJob
}

function cleanContent(input: ApplicationDraftInput) {
  const subject = input.subject.replace(/[\r\n]+/g, ' ').trim()
  const emailBody = input.emailBody.trim()
  const coverLetter = input.coverLetter.trim()
  if (!subject) throw new Error('Add a subject line.')
  if (subject.length > MAX_SUBJECT_LENGTH) throw new Error(`Keep the subject under ${MAX_SUBJECT_LENGTH} characters.`)
  if (!emailBody) throw new Error('Add an email message.')
  if (emailBody.length + coverLetter.length > MAX_BODY_LENGTH) {
    throw new Error('The email and cover letter are too long to send. Shorten them and try again.')
  }
  const recipient = input.recipient?.trim() || null
  if (recipient && !EMAIL_PATTERN.test(recipient)) throw new Error('Enter one valid email address in the To field.')
  return { subject, emailBody, coverLetter, recipient }
}

// The stored draft, or null. Never calls Gemini.
export async function getApplicationDraft(userId: string, jobId: string): Promise<ApplicationDraft | null> {
  const row = await prisma.applicationDraft.findFirst({
    where: { userId, jobId, deleted: false, job: { deleted: false } },
    include: { job: { select: { description: true } } }
  })
  return row ? serializeDraft(row, row.job.description) : null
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

  const content = await withMlRetry(() =>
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
  )

  // A new draft replaces the old one, a sent one included: the user pressed Draft again on
  // purpose. The recipient they chose before is kept.
  const row = await prisma.applicationDraft.upsert({
    where: { userId_jobId: { userId, jobId } },
    update: { ...content, status: 'DRAFT', sentAt: null, gmailMessageId: null, deleted: false },
    create: { userId, jobId, ...content }
  })
  return serializeDraft(row, job.description)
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

// Keeps the user's edits. Never sends anything.
export async function saveApplicationDraft(
  userId: string,
  jobId: string,
  input: ApplicationDraftInput
): Promise<ApplicationDraft> {
  const savedJob = await findSavedJobOrThrow(userId, jobId)
  const existing = await prisma.applicationDraft.findFirst({ where: { userId, jobId, deleted: false } })
  if (!existing) throw new Error('Draft an application for this job first.')
  if (existing.status === 'SENT') throw new Error('This application was already sent. Start a new draft to change it.')

  const row = await prisma.applicationDraft.update({
    where: { id: existing.id },
    data: cleanContent(input)
  })
  return serializeDraft(row, savedJob.job.description)
}

// The one place an application email leaves Angkop. Reached only from the dashboard's Approve and
// Send confirmation, with the text the user just reviewed and a Gmail token they granted for it.
export async function sendApplicationDraft(
  userId: string,
  jobId: string,
  input: ApplicationDraftInput,
  gmailAccessToken: string
) {
  const [savedJob, existing, user] = await Promise.all([
    findSavedJobOrThrow(userId, jobId),
    prisma.applicationDraft.findFirst({ where: { userId, jobId, deleted: false } }),
    prisma.user.findFirstOrThrow({ where: { id: userId, deleted: false }, select: { email: true } })
  ])
  if (!existing) throw new Error('Draft an application for this job first.')
  if (existing.status === 'SENT') throw new Error('This application was already sent.')

  const content = cleanContent(input)
  if (!content.recipient) throw new Error('Add the email address to send this application to.')

  const body = content.coverLetter ? `${content.emailBody}\n\n---\n\n${content.coverLetter}` : content.emailBody

  try {
    await verifyGmailAccessToken(gmailAccessToken, user.email)
  } catch (error) {
    if (error instanceof GmailSendError) throw error
    logger.warn({ error }, 'Gmail token check failed')
    throw new Error('Could not reach Google to confirm your Gmail access. Try again.')
  }

  // Saved before sending, so what is stored is exactly what the user approved even if the send fails.
  await prisma.applicationDraft.update({ where: { id: existing.id }, data: content })

  let gmailMessageId: string
  try {
    gmailMessageId = await sendGmailMessage(gmailAccessToken, { to: content.recipient, subject: content.subject, body })
  } catch (error) {
    if (error instanceof GmailSendError) throw error
    logger.warn({ error }, 'Gmail send request failed')
    throw new Error('Could not reach Gmail. Your draft is saved, so try again in a moment.')
  }

  const [draftRow, updatedSavedJob] = await Promise.all([
    prisma.applicationDraft.update({
      where: { id: existing.id },
      data: { status: 'SENT', sentAt: new Date(), gmailMessageId }
    }),
    // Sending is applying: a job still marked Pending moves to Applied. A later stage stays put.
    savedJob.status === 'PENDING'
      ? prisma.savedJob.update({
          where: { id: savedJob.id },
          data: { status: 'APPLIED' },
          include: { job: { select: SAVED_JOB_JOB_SELECT } }
        })
      : Promise.resolve(savedJob),
    prisma.interaction.create({
      data: { userId, jobId, eventType: 'apply', weight: INTERACTION_WEIGHTS.apply, platform: savedJob.job.platform }
    })
  ])

  return {
    draft: serializeDraft(draftRow, savedJob.job.description),
    savedJob: serializeSavedJob(updatedSavedJob)
  }
}
