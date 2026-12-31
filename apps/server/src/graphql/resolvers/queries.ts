import { APPLICATION_STATUS_ORDER, MATCH_SCORE_THRESHOLDS } from '@angkop/shared'
import type { Prisma } from '@prisma/client'
import { getAiUsage } from '../../lib/ai-use'
import { prisma } from '../../lib/prisma'
import type {
  ApplicationStatus,
  InteractionEventType,
  JourneyMilestone,
  JourneyMilestoneKind,
  SavedJobSortField,
  SkillGap,
  SkillGapJobSummary,
  SkillGapSort,
  SortDirection
} from '@angkop/shared'
import {
  DEFAULT_INTERACTION_HISTORY_PAGE_SIZE,
  DEFAULT_JOB_MATCHES_PAGE_SIZE,
  MAX_INTERACTION_HISTORY_PAGE_SIZE,
  VALID_EVENT_TYPES,
  DEFAULT_SAVED_JOBS_PAGE_SIZE,
  DEFAULT_SKILL_GAPS_PAGE_SIZE,
  IN_PROGRESS_SAVED_JOB_STATUSES,
  MAX_JOB_MATCHES_PAGE_SIZE,
  MAX_SAVED_JOBS_PAGE_SIZE,
  MAX_SKILL_GAPS_PAGE_SIZE,
  SAVED_JOB_JOB_SELECT,
  STALE_SAVED_JOB_DAYS,
  DEFAULT_UP_NEXT_LIMIT,
  MAX_UP_NEXT_LIMIT
} from './constants'
import {
  computeHybridScoresByJobId,
  computeScoredJobs,
  getJobMatchBreakdown,
  getStoredMatchExplanation,
  hydrateJobMatches,
  loadProfileForMe,
  serializeSavedJob
} from './helpers'
import { getSkillGapReport, getStoredSkillGapExplanations } from './skill-gaps'
import { getApplicationDraft } from './application-drafts'
import type { GraphQLContext } from './types'

const IN_PROGRESS_STATUS_SET = new Set<ApplicationStatus>(IN_PROGRESS_SAVED_JOB_STATUSES)

type JobMatchesArgs = {
  page?: number | null
  pageSize?: number | null
  search?: string | null
  skill?: string | null
}

type SkillGapsArgs = {
  page?: number | null
  pageSize?: number | null
  // GraphQL's SkillGapSort enum has already validated this.
  sortBy?: SkillGapSort | null
  jobId?: string | null
}

type SavedJobsArgs = {
  page?: number | null
  pageSize?: number | null
  status?: ApplicationStatus | null
  statuses?: ApplicationStatus[] | null
  search?: string | null
  sortBy?: SavedJobSortField | null
  sortDirection?: SortDirection | null
}

// id breaks ties, so rows with the same date keep one order and pages never overlap.
function savedJobsOrderBy(
  sortBy?: SavedJobSortField | null,
  sortDirection?: SortDirection | null
): Prisma.SavedJobOrderByWithRelationInput[] {
  const direction: Prisma.SortOrder = sortDirection === 'ASC' ? 'asc' : 'desc'
  if (sortBy === 'INTERVIEW_DATE') {
    return [
      { interviewDate: { sort: direction, nulls: 'last' } },
      { createdAt: 'desc' },
      { id: 'desc' }
    ]
  }
  return [{ createdAt: direction }, { id: direction }]
}

type InteractionHistoryArgs = {
  page?: number | null
  pageSize?: number | null
  eventType?: string | null
}

const FIRST_EVENT_MILESTONES: Record<InteractionEventType, JourneyMilestoneKind> = {
  view: 'FIRST_VIEW',
  save: 'FIRST_SAVE',
  apply: 'FIRST_APPLY',
  dismiss: 'FIRST_DISMISS'
}

const MANILA_DATE = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' })

// Interview dates are stored as UTC midnight of the chosen day, so today is too: the day it is in
// the Philippines, whatever timezone the server runs in.
function startOfTodayInManila(): Date {
  return new Date(MANILA_DATE.format(new Date()))
}

const VALID_EVENT_TYPE_SET = new Set<string>(VALID_EVENT_TYPES)

function isInteractionEventType(value: string): value is InteractionEventType {
  return VALID_EVENT_TYPE_SET.has(value)
}

export const queryResolvers = {
  me: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
    const user = await prisma.user.findFirstOrThrow({ where: { id: context.userId, deleted: false } })
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      // A function, not an awaited value: graphql-js's default field resolver calls it only
      // when the query actually selects `profile`. Awaiting it here ran the profile's ~8
      // queries on every page, because AppShellMe (email + name only) hits this resolver too.
      profile: () => loadProfileForMe(context.userId)
    }
  },

  jobMatches: async (_parent: unknown, args: JobMatchesArgs, context: GraphQLContext) => {
    // Saved and dismissed jobs are already excluded here (see computeScoredJobs).
    const allMatches = await computeScoredJobs(context.userId)
    // Below MINIMUM the match is too weak to be worth showing at all — excluded from the
    // browse list entirely, not just styled differently like the STRONG/PARTIAL labels. Judged
    // without preferences: a job in the wrong place ranks lower, but it is never hidden for it.
    const visibleMatches = allMatches.filter(
      (match) => Math.max(match.hybridScore, match.scoreWithoutPreferences) >= MATCH_SCORE_THRESHOLDS.MINIMUM
    )
    const strongMatchCount = visibleMatches.filter(
      (match) => match.hybridScore >= MATCH_SCORE_THRESHOLDS.STRONG
    ).length

    const search = args.search?.trim().toLowerCase()
    const skill = args.skill?.trim()
    const filtered = visibleMatches
      .filter((match) =>
        search
          ? match.title.toLowerCase().includes(search) ||
            match.company.toLowerCase().includes(search) ||
            match.requiredSkills.some((jobSkill) => jobSkill.toLowerCase().includes(search))
          : true
      )
      .filter((match) => (skill ? match.requiredSkills.includes(skill) : true))

    const page = Math.max(1, args.page ?? 1)
    const pageSize = Math.min(Math.max(1, args.pageSize ?? DEFAULT_JOB_MATCHES_PAGE_SIZE), MAX_JOB_MATCHES_PAGE_SIZE)
    const start = (page - 1) * pageSize

    return {
      items: await hydrateJobMatches(context.userId, filtered.slice(start, start + pageSize)),
      total: filtered.length,
      strongMatchCount
    }
  },

  jobMatchBreakdown: async (_parent: unknown, args: { jobId: string }, context: GraphQLContext) => {
    return getJobMatchBreakdown(context.userId, args.jobId)
  },

  jobMatchExplanation: async (_parent: unknown, args: { jobId: string }, context: GraphQLContext) => {
    return getStoredMatchExplanation(context.userId, args.jobId)
  },

  skillGaps: async (_parent: unknown, args: SkillGapsArgs, context: GraphQLContext) => {
    // A cache hit is a single Redis round trip with no Postgres reads (see getSkillGapReport).
    const result = await getSkillGapReport(context.userId)

    // The filter's options: every saved job with a gap, ordered by how many gaps it has.
    const summaryByJobId = new Map<string, SkillGapJobSummary>()
    for (const gap of result.missingSkills) {
      for (const job of gap.jobs) {
        const summary = summaryByJobId.get(job.id)
        if (summary) summary.gapCount += 1
        else summaryByJobId.set(job.id, { ...job, gapCount: 1 })
      }
    }
    const jobs = Array.from(summaryByJobId.values()).sort((a, b) => b.gapCount - a.gapCount)

    const filtered: SkillGap[] = []
    let courseCount = 0
    for (const gap of result.missingSkills) {
      if (args.jobId && !gap.jobs.some((job) => job.id === args.jobId)) continue
      filtered.push(gap)
      courseCount += gap.courses.length
    }

    // The cached list is already LEAST_FAMILIAR (the ML service sorts by confidence). Ties on
    // demand fall back to that order, since sort() is stable.
    if (args.sortBy === 'MOST_NEEDED') {
      filtered.sort((a, b) => b.jobs.length - a.jobs.length)
    }

    const page = Math.max(1, args.page ?? 1)
    const pageSize = Math.min(Math.max(1, args.pageSize ?? DEFAULT_SKILL_GAPS_PAGE_SIZE), MAX_SKILL_GAPS_PAGE_SIZE)
    const start = (page - 1) * pageSize

    return {
      items: filtered.slice(start, start + pageSize),
      total: filtered.length,
      courseCount,
      jobs
    }
  },

  skillGap: async (_parent: unknown, args: { skill: string }, context: GraphQLContext) => {
    const report = await getSkillGapReport(context.userId)
    return report.missingSkills.find((gap) => gap.skill === args.skill) ?? null
  },

  // The stored AI explanations for these skills, for the ones still current. Never calls Gemini.
  skillGapExplanations: async (_parent: unknown, args: { skills: string[] }, context: GraphQLContext) => {
    return getStoredSkillGapExplanations(context.userId, args.skills.slice(0, MAX_SKILL_GAPS_PAGE_SIZE))
  },

  aiUsage: (_parent: unknown, _args: unknown, context: GraphQLContext) => getAiUsage(context.userId),

  savedJobCount: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
    return prisma.savedJob.count({
      where: { userId: context.userId, deleted: false, job: { deleted: false } }
    })
  },

  // Just the ids — lets a page (e.g. /listings, which is public/unauthenticated) show
  // which jobs the signed-in viewer already saved, without paying for savedJobs' hybrid
  // score computation when all that's needed is "is this one bookmarked".
  savedJobIds: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
    const savedJobs = await prisma.savedJob.findMany({
      where: { userId: context.userId, deleted: false, job: { deleted: false } },
      select: { jobId: true }
    })
    return savedJobs.map((savedJob) => savedJob.jobId)
  },

  savedJobs: async (_parent: unknown, args: SavedJobsArgs, context: GraphQLContext) => {
    const search = args.search?.trim()
    const where: Prisma.SavedJobWhereInput = {
      userId: context.userId,
      deleted: false,
      job: {
        deleted: false,
        ...(search
          ? {
              OR: [
                { title: { contains: search, mode: 'insensitive' } },
                { company: { contains: search, mode: 'insensitive' } }
              ]
            }
          : {})
      },
      ...(args.status
        ? { status: args.status }
        : args.statuses && args.statuses.length > 0
          ? { status: { in: args.statuses } }
          : {})
    }

    const page = Math.max(1, args.page ?? 1)
    const pageSize = Math.min(Math.max(1, args.pageSize ?? DEFAULT_SAVED_JOBS_PAGE_SIZE), MAX_SAVED_JOBS_PAGE_SIZE)

    const [savedJobs, total, interactionCount] = await Promise.all([
      prisma.savedJob.findMany({
        where,
        include: { job: { select: SAVED_JOB_JOB_SELECT } },
        orderBy: savedJobsOrderBy(args.sortBy, args.sortDirection),
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      prisma.savedJob.count({ where }),
      // The blend weight for the scores below, fetched alongside the page instead of after it.
      prisma.interaction.count({ where: { userId: context.userId, deleted: false } })
    ])

    const scoresByJobId = await computeHybridScoresByJobId(
      context.userId,
      savedJobs.map((savedJob) => savedJob.job),
      interactionCount
    )

    return {
      items: savedJobs.map((savedJob) => serializeSavedJob(savedJob, scoresByJobId.get(savedJob.jobId) ?? 0)),
      total
    }
  },

  // No hybrid scores: the panel doesn't show them, and skipping them keeps this query cheap.
  savedJobsUpNext: async (_parent: unknown, args: { limit?: number | null }, context: GraphQLContext) => {
    const take = Math.min(Math.max(1, args.limit ?? DEFAULT_UP_NEXT_LIMIT), MAX_UP_NEXT_LIMIT)
    const baseWhere = { userId: context.userId, deleted: false, job: { deleted: false } }
    const staleBefore = new Date(Date.now() - STALE_SAVED_JOB_DAYS * 24 * 60 * 60 * 1000)

    const [upcoming, stale] = await Promise.all([
      prisma.savedJob.findMany({
        where: { ...baseWhere, interviewDate: { gte: startOfTodayInManila() } },
        include: { job: { select: SAVED_JOB_JOB_SELECT } },
        orderBy: [{ interviewDate: 'asc' }, { id: 'asc' }],
        take
      }),
      prisma.savedJob.findMany({
        where: { ...baseWhere, status: { in: ['PENDING', 'APPLIED'] }, updatedAt: { lt: staleBefore } },
        include: { job: { select: SAVED_JOB_JOB_SELECT } },
        orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
        take
      })
    ])

    return {
      upcomingInterviews: upcoming.map((savedJob) => serializeSavedJob(savedJob)),
      needsAttention: stale.map((savedJob) => serializeSavedJob(savedJob))
    }
  },

  savedJob: async (_parent: unknown, args: { jobId: string }, context: GraphQLContext) => {
    const savedJob = await prisma.savedJob.findFirst({
      where: { userId: context.userId, jobId: args.jobId, deleted: false, job: { deleted: false } },
      include: { job: { select: SAVED_JOB_JOB_SELECT } }
    })
    if (!savedJob) return null
    const interactionCount = await prisma.interaction.count({ where: { userId: context.userId, deleted: false } })
    const scoresByJobId = await computeHybridScoresByJobId(context.userId, [savedJob.job], interactionCount)
    return serializeSavedJob(savedJob, scoresByJobId.get(savedJob.jobId) ?? 0)
  },

  applicationDraft: async (_parent: unknown, args: { jobId: string }, context: GraphQLContext) => {
    return getApplicationDraft(context.userId, args.jobId)
  },

  // Independent of the list's current page/status filter — always the full picture, since
  // that's what the stats row is for.
  savedJobStats: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
    const baseWhere = { userId: context.userId, deleted: false, job: { deleted: false } }
    // Two queries, not one count per figure: each Promise.all branch holds a connection from a
    // small pool (connection_limit in DATABASE_URL), and the dashboard loads this alongside
    // other queries. total, inProgress and successful are all sums of the per-status counts.
    const [statusGroups, upcomingInterviews] = await Promise.all([
      prisma.savedJob.groupBy({ by: ['status'], where: baseWhere, _count: { _all: true } }),
      prisma.savedJob.count({ where: { ...baseWhere, interviewDate: { gte: startOfTodayInManila() } } })
    ])
    const countsByStatus = new Map<string, number>(statusGroups.map((group) => [group.status, group._count._all]))
    const statusCounts = APPLICATION_STATUS_ORDER.map((status) => ({
      status,
      count: countsByStatus.get(status) ?? 0
    }))

    let total = 0
    let inProgress = 0
    for (const { status, count } of statusCounts) {
      total += count
      if (IN_PROGRESS_STATUS_SET.has(status)) inProgress += count
    }
    const successful = countsByStatus.get('SUCCESSFUL') ?? 0

    return { total, inProgress, upcomingInterviews, successful, statusCounts }
  },

  // "Jobs applied" on the profile page — any saved job that's moved past PENDING.
  appliedJobCount: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
    return prisma.savedJob.count({
      where: { userId: context.userId, deleted: false, job: { deleted: false }, status: { not: 'PENDING' } }
    })
  },

  savedCourses: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
    return prisma.savedCourse.findMany({
      where: { userId: context.userId, deleted: false },
      orderBy: { createdAt: 'desc' }
    })
  },

  // The History page's list: every view, save, apply and dismiss, newest first. Interactions on a
  // job that has since been removed are left out, so the rows and the total always agree.
  interactionHistory: async (_parent: unknown, args: InteractionHistoryArgs, context: GraphQLContext) => {
    if (args.eventType && !isInteractionEventType(args.eventType)) {
      throw new Error(`eventType must be one of ${VALID_EVENT_TYPES.join(', ')}`)
    }

    const where = {
      userId: context.userId,
      deleted: false,
      job: { deleted: false },
      ...(args.eventType ? { eventType: args.eventType } : {})
    }
    const page = Math.max(1, args.page ?? 1)
    const pageSize = Math.min(
      Math.max(1, args.pageSize ?? DEFAULT_INTERACTION_HISTORY_PAGE_SIZE),
      MAX_INTERACTION_HISTORY_PAGE_SIZE
    )

    const [interactions, total] = await Promise.all([
      prisma.interaction.findMany({
        where,
        select: {
          id: true,
          eventType: true,
          createdAt: true,
          job: { select: { id: true, title: true, company: true } }
        },
        // id breaks ties between events logged in the same millisecond, so pages never overlap.
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      prisma.interaction.count({ where })
    ])

    const items = []
    for (const interaction of interactions) {
      // Every write path validates eventType, so this only skips a row written by hand.
      if (!isInteractionEventType(interaction.eventType)) continue
      items.push({
        id: interaction.id,
        eventType: interaction.eventType,
        createdAt: interaction.createdAt.toISOString(),
        job: interaction.job
      })
    }

    return { items, total }
  },

  // The History page's roadmap. Milestones are the first time each thing happened; application
  // progress comes from savedJobStats, which the page asks for alongside this.
  journey: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
    const userId = context.userId
    const [user, profile, eventGroups, gapGroups, userSkills] = await Promise.all([
      prisma.user.findFirst({ where: { id: userId, deleted: false }, select: { createdAt: true } }),
      prisma.userProfile.findFirst({ where: { userId, deleted: false }, select: { createdAt: true } }),
      prisma.interaction.groupBy({
        by: ['eventType'],
        where: { userId, deleted: false, job: { deleted: false } },
        _count: { _all: true },
        _min: { createdAt: true }
      }),
      prisma.skillGapRecord.groupBy({
        by: ['skill'],
        where: { userId, deleted: false, job: { deleted: false } },
        _min: { createdAt: true }
      }),
      prisma.userSkill.findMany({
        where: { userId, deleted: false, skill: { deleted: false } },
        select: { skill: { select: { name: true } } }
      })
    ])

    const milestones: JourneyMilestone[] = []
    if (user) milestones.push({ kind: 'JOINED', date: user.createdAt.toISOString() })
    if (profile) milestones.push({ kind: 'PROFILE_COMPLETED', date: profile.createdAt.toISOString() })

    const countsByEventType = new Map<InteractionEventType, number>()
    for (const group of eventGroups) {
      if (!isInteractionEventType(group.eventType)) continue
      countsByEventType.set(group.eventType, group._count._all)
      const firstAt = group._min.createdAt
      if (firstAt) milestones.push({ kind: FIRST_EVENT_MILESTONES[group.eventType], date: firstAt.toISOString() })
    }

    // Matched case-insensitively, the same way the skill gap report compares skills.
    const profileSkillNames = new Set(userSkills.map((userSkill) => userSkill.skill.name.toLowerCase()))
    const flaggedSkills = new Set<string>()
    let firstGapAt: Date | null = null
    for (const group of gapGroups) {
      flaggedSkills.add(group.skill.toLowerCase())
      const flaggedAt = group._min.createdAt
      if (flaggedAt && (!firstGapAt || flaggedAt < firstGapAt)) firstGapAt = flaggedAt
    }
    if (firstGapAt) milestones.push({ kind: 'FIRST_SKILL_GAP', date: firstGapAt.toISOString() })

    let skillGapsClosed = 0
    for (const skill of flaggedSkills) {
      if (profileSkillNames.has(skill)) skillGapsClosed += 1
    }

    // ISO strings in UTC sort the same as the dates they hold.
    milestones.sort((a, b) => a.date.localeCompare(b.date))

    return {
      milestones,
      eventCounts: VALID_EVENT_TYPES.map((eventType) => ({ eventType, count: countsByEventType.get(eventType) ?? 0 })),
      skillGapsFlagged: flaggedSkills.size,
      skillGapsClosed
    }
  }
}
