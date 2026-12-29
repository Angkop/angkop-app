import { INTERACTION_WEIGHTS, type ApplicationStatus, type InteractionEventType } from '@angkop/shared'
import { prisma } from '../../lib/prisma'
import { invalidateSkillGapsForUser } from '../../lib/redis'
import { SAVED_JOB_JOB_SELECT } from './constants'

type InteractionJob = { id: string; platform: string }

const WITH_JOB = { job: { select: SAVED_JOB_JOB_SELECT } } as const

function findJobOrThrow(jobId: string): Promise<InteractionJob> {
  return prisma.job.findFirstOrThrow({ where: { id: jobId, deleted: false }, select: { id: true, platform: true } })
}

async function createInteraction(userId: string, job: InteractionJob, eventType: InteractionEventType): Promise<void> {
  await prisma.interaction.create({
    data: { userId, jobId: job.id, eventType, weight: INTERACTION_WEIGHTS[eventType], platform: job.platform }
  })
}

// Applying is the strongest signal and happens once per job, however many stages it then goes through.
async function recordApplication(userId: string, job: InteractionJob): Promise<void> {
  const recorded = await prisma.interaction.findFirst({
    where: { userId, jobId: job.id, eventType: 'apply', deleted: false },
    select: { id: true }
  })
  if (!recorded) await createInteraction(userId, job, 'apply')
}

// Puts the job in the user's saved jobs. True when it wasn't there already.
async function ensureSaved(userId: string, jobId: string): Promise<boolean> {
  // SAFE: reads the row whether or not it is deleted, to tell a re-save from a first save.
  const existing = await prisma.savedJob.findUnique({
    where: { userId_jobId: { userId, jobId } },
    select: { deleted: true }
  })
  if (existing && !existing.deleted) return false

  // Saving a removed job again starts over: its old status, tags and interview date were removed
  // with it, as the confirmation dialog says.
  const fresh = { deleted: false, status: 'PENDING' as const, tags: [], interviewDate: null, createdAt: new Date() }
  await prisma.savedJob.upsert({
    where: { userId_jobId: { userId, jobId } },
    update: fresh,
    create: { userId, jobId }
  })
  await invalidateSkillGapsForUser(userId)
  return true
}

export async function saveJobForUser(userId: string, jobId: string) {
  const job = await findJobOrThrow(jobId)
  // Saving also counts as the 'save' signal the collaborative model trains on, once per save.
  if (await ensureSaved(userId, job.id)) await createInteraction(userId, job, 'save')
  return prisma.savedJob.findFirstOrThrow({ where: { userId, jobId: job.id, deleted: false }, include: WITH_JOB })
}

// The user says they applied: the job joins their applications (if it wasn't there) as Applied. One
// that is already further along keeps its status.
async function markApplied(userId: string, job: InteractionJob): Promise<void> {
  await ensureSaved(userId, job.id)
  await prisma.savedJob.updateMany({
    where: { userId, jobId: job.id, deleted: false, status: 'PENDING' },
    data: { status: 'APPLIED' }
  })
  await recordApplication(userId, job)
}

export async function logInteractionForUser(
  userId: string,
  jobId: string,
  eventType: InteractionEventType
): Promise<void> {
  if (eventType === 'save') {
    await saveJobForUser(userId, jobId)
    return
  }
  const job = await findJobOrThrow(jobId)
  if (eventType === 'apply') await markApplied(userId, job)
  else await createInteraction(userId, job, eventType)
  // No score-cache invalidation: the interaction count changes every job's hybrid score, but it is
  // read live and applied to the cached scores on each read (see lib/score-job.ts).
}

export async function updateSavedJobStatusForUser(userId: string, jobId: string, status: ApplicationStatus) {
  const savedJob = await prisma.savedJob.update({
    where: { userId_jobId: { userId, jobId }, deleted: false },
    data: { status },
    include: WITH_JOB
  })
  if (status === 'PENDING') {
    // Moved back to "not applied yet", so the application never happened.
    await prisma.interaction.updateMany({
      where: { userId, jobId, eventType: 'apply', deleted: false },
      data: { deleted: true }
    })
  } else {
    await recordApplication(userId, savedJob.job)
  }
  return savedJob
}
