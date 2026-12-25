export type Platform = 'demo' | 'jobstreet' | 'indeed' | 'linkedin' | 'kalibrr' | 'philjobnet' | 'glassdoor'

export type InteractionEventType = 'view' | 'save' | 'apply' | 'dismiss'

export const INTERACTION_WEIGHTS: Record<InteractionEventType, number> = {
  apply: 5,
  save: 3,
  view: 1,
  dismiss: -2
}

export const INTERACTION_EVENT_TYPES: InteractionEventType[] = ['view', 'save', 'apply', 'dismiss']

export const INTERACTION_EVENT_LABELS: Record<InteractionEventType, string> = {
  view: 'Viewed',
  save: 'Saved',
  apply: 'Applied',
  dismiss: 'Dismissed'
}

// One row of the History page: what the user did, to which job, and when. The job carries only
// what the row shows, never its description or embedding.
export type InteractionHistoryItem = {
  id: number
  eventType: InteractionEventType
  createdAt: string
  job: {
    id: string
    title: string
    company: string
  }
}

export type InteractionHistoryPage = {
  items: InteractionHistoryItem[]
  total: number
}

export type JourneyMilestoneKind =
  | 'JOINED'
  | 'PROFILE_COMPLETED'
  | 'FIRST_VIEW'
  | 'FIRST_SAVE'
  | 'FIRST_APPLY'
  | 'FIRST_DISMISS'
  | 'FIRST_SKILL_GAP'

export type JourneyMilestone = {
  kind: JourneyMilestoneKind
  date: string
}

export type JourneyEventCount = {
  eventType: InteractionEventType
  count: number
}

// The History page's roadmap: dated firsts from the user's first day to now, activity totals, and
// how many flagged skill gaps are now on the profile.
export type Journey = {
  milestones: JourneyMilestone[]
  eventCounts: JourneyEventCount[]
  skillGapsFlagged: number
  skillGapsClosed: number
}

export type MatchLabel = 'Strong Match' | 'Partial Match' | 'Weak Match'

export const MATCH_SCORE_THRESHOLDS = {
  STRONG: 0.7,
  PARTIAL: 0.4,
  // Below this, a job never appears in the matches browse list at all — too weak a
  // signal to be worth showing, as opposed to PARTIAL/STRONG which only affect the label.
  MINIMUM: 0.4
} as const

export function getMatchLabel(score: number): MatchLabel {
  if (score >= MATCH_SCORE_THRESHOLDS.STRONG) return 'Strong Match'
  if (score >= MATCH_SCORE_THRESHOLDS.PARTIAL) return 'Partial Match'
  return 'Weak Match'
}

export type CareerLevel = 'STUDENT' | 'ENTRY_LEVEL' | 'JUNIOR' | 'MID_LEVEL' | 'SENIOR' | 'LEAD' | 'MANAGER'

export const CAREER_LEVEL_LABELS: Record<CareerLevel, string> = {
  STUDENT: 'Student',
  ENTRY_LEVEL: 'Entry level',
  JUNIOR: 'Junior',
  MID_LEVEL: 'Mid level',
  SENIOR: 'Senior',
  LEAD: 'Lead',
  MANAGER: 'Manager'
}

export type WorkSetup = 'REMOTE' | 'HYBRID' | 'ONSITE'

export const WORK_SETUP_LABELS: Record<WorkSetup, string> = {
  REMOTE: 'Remote',
  HYBRID: 'Hybrid',
  ONSITE: 'Onsite'
}

export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP' | 'FREELANCE'

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  FULL_TIME: 'Full-time',
  PART_TIME: 'Part-time',
  CONTRACT: 'Contract',
  INTERNSHIP: 'Internship',
  FREELANCE: 'Freelance'
}

export type SalaryPeriod = 'HOURLY' | 'DAILY' | 'MONTHLY' | 'YEARLY'

export const SALARY_PERIOD_SUFFIXES: Record<SalaryPeriod, string> = {
  HOURLY: '/hr',
  DAILY: '/day',
  MONTHLY: '/mo',
  YEARLY: '/yr'
}

export type SkillLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'

export const SKILL_LEVEL_LABELS: Record<SkillLevel, string> = {
  BEGINNER: 'Beginner',
  INTERMEDIATE: 'Intermediate',
  ADVANCED: 'Advanced'
}

export type LanguageProficiency = 'BASIC' | 'CONVERSATIONAL' | 'PROFESSIONAL' | 'NATIVE'

export const LANGUAGE_PROFICIENCY_LABELS: Record<LanguageProficiency, string> = {
  BASIC: 'Basic',
  CONVERSATIONAL: 'Conversational',
  PROFESSIONAL: 'Professional',
  NATIVE: 'Native'
}

export type ProfileSkill = {
  name: string
  category: string | null
  level: SkillLevel | null
  years: number | null
}

export type Education = {
  school: string
  degree: string | null
  fieldOfStudy: string | null
  startYear: number | null
  endYear: number | null
  description: string | null
}

export type WorkExperience = {
  title: string
  company: string
  location: string | null
  employmentType: EmploymentType | null
  description: string | null
  startDate: string
  endDate: string | null
  current: boolean
}

export type Certification = {
  name: string
  issuer: string
  issueDate: string | null
  expirationDate: string | null
  credentialId: string | null
  credentialUrl: string | null
}

export type Project = {
  name: string
  description: string
  technologies: string[]
  url: string | null
  startDate: string | null
  endDate: string | null
}

export type Language = {
  language: string
  proficiency: LanguageProficiency | null
}

export type UserPreference = {
  desiredRoles: string[]
  preferredLocations: string[]
  preferredJobTypes: EmploymentType[]
  preferredIndustries: string[]
  workSetup: WorkSetup | null
  minimumSalary: number | null
  maximumSalary: number | null
  willingToRelocate: boolean
  willingToRemote: boolean
}

export type UserProfile = {
  id: string
  userId: string
  headline: string | null
  about: string | null
  skills: ProfileSkill[]
  skillsText: string
  careerLevel: CareerLevel | null
  location: string | null
  resumeFileName: string | null
  education: Education[]
  experience: WorkExperience[]
  certifications: Certification[]
  projects: Project[]
  languages: Language[]
  preferences: UserPreference | null
}

export type Job = {
  id: string
  platformJobId: string
  platform: Platform
  title: string
  company: string
  description: string
  requiredSkills: string[]
  url: string
  sourceName?: string | null
  sourceUrl?: string | null
}

export type JobMatch = {
  job: Job
  semanticScore: number
  collaborativeScore: number
  hybridScore: number
  // How many of the job's required skills aren't listed on the user's profile
  missingSkillCount: number
}

// A saved job that lists a skill the user doesn't have yet.
export type SkillGapJob = {
  id: string
  title: string
  company: string
}

export type SkillGap = {
  skill: string
  // 1 - similarity to the user's closest skill: higher means further from anything they know.
  confidence: number
  // The user's own skill that came closest in meaning, or null when they have no skills.
  closestUserSkill: string | null
  // The saved jobs that require this skill, newest saved first.
  jobs: SkillGapJob[]
  courses: Course[]
}

export type SkillGapSort = 'MOST_NEEDED' | 'LEAST_FAMILIAR'

// A saved job in the skill gap report's job filter, with how many gaps it accounts for.
export type SkillGapJobSummary = SkillGapJob & {
  gapCount: number
}

export type SkillGapPage = {
  items: SkillGap[]
  total: number
  // Courses across every gap that matches the filter, not just this page.
  courseCount: number
  // Every saved job with at least one gap, regardless of the filter.
  jobs: SkillGapJobSummary[]
}

export type Course = {
  title: string
  provider: string
  url: string
  thumbnail?: string | null
  description?: string | null
}

export type ApplicationStatus =
  | 'PENDING'
  | 'APPLIED'
  | 'AWAITING_INTERVIEW'
  | 'ONGOING_INTERVIEW'
  | 'INTERVIEWED'
  | 'SUCCESSFUL'
  | 'UNSUCCESSFUL'

export const APPLICATION_STATUS_ORDER: ApplicationStatus[] = [
  'PENDING',
  'APPLIED',
  'AWAITING_INTERVIEW',
  'ONGOING_INTERVIEW',
  'INTERVIEWED',
  'SUCCESSFUL',
  'UNSUCCESSFUL'
]

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  PENDING: 'Pending',
  APPLIED: 'Applied',
  AWAITING_INTERVIEW: 'Awaiting interview',
  ONGOING_INTERVIEW: 'Ongoing interview',
  INTERVIEWED: 'Interviewed',
  SUCCESSFUL: 'Successful',
  UNSUCCESSFUL: 'Unsuccessful'
}

// How the Applications table can be ordered. Sorting runs on the server, before paging.
export type SavedJobSortField = 'SAVED_AT' | 'INTERVIEW_DATE'

export type SortDirection = 'ASC' | 'DESC'

export type SavedJob = {
  id: number
  job: Job
  status: ApplicationStatus
  tags: string[]
  interviewDate: string | null
  createdAt: string
  // Last change to the status, tags or interview date: drives the "no update in N days" nudges.
  updatedAt: string
  hybridScore: number
}

export type ApplicationDraftStatus = 'DRAFT' | 'SENT'

// The three pieces Gemini writes for one saved job. The user edits all three before sending.
export type ApplicationDraftContent = {
  subject: string
  emailBody: string
  coverLetter: string
}

export type ApplicationDraft = ApplicationDraftContent & {
  jobId: string
  // Where the user chose to send it. Null until they type or accept one.
  recipient: string | null
  // An address found in the job description, offered as a starting point. Never sent to on its own.
  suggestedRecipient: string | null
  status: ApplicationDraftStatus
  sentAt: string | null
  updatedAt: string
}

export type ApplicationDraftRequest = {
  jobTitle: string
  jobCompany: string
  jobDescription: string
  jobRequiredSkills: string[]
  matchingSkills: string[]
  missingSkills: string[]
  userName: string | null
  userSkillsText: string
}

export type ApplicationDraftResponse = ApplicationDraftContent

export type SavedCourse = {
  id: number
  title: string
  provider: string
  url: string
}

export type EmbedRequest = {
  text: string
}

export type EmbedResponse = {
  embedding: number[]
}

// all-MiniLM-L6-v2's fixed output size — used as the zero-vector fallback length for a
// user who hasn't completed onboarding yet (no stored UserProfile.embedding).
export const EMBEDDING_DIMENSIONS = 384

// Embeddings in, not raw text — the job's embedding is already computed once at ingestion
// (Job.embedding) and the user's once per profile save (UserProfile.embedding), so scoring
// a job is plain cosine-similarity math instead of a live Sentence-BERT inference call.
export type RecommendRequest = {
  userId: string
  jobId: string
  userEmbedding: number[]
  jobEmbedding: number[]
  userInteractionCount: number
}

export type RecommendResponse = {
  semanticScore: number
  collaborativeScore: number
  hybridScore: number
  collaborativeWeight: number
}

// Just the collaborative half of the score. The server computes the semantic half itself from the
// embeddings it keeps in memory, so only ids go to the ML service, not every job's 384 numbers.
export type CollaborativeBatchRequest = {
  userId: string
  jobIds: string[]
}

export type CollaborativeBatchResponse = {
  // The score for any job missing from `scores`: the model has never seen it (or this user).
  defaultScore: number
  // Only the jobs the model was trained on.
  scores: Record<string, number>
}

// The collaborative score's share of the hybrid blend grows with the user's interaction count
// up to a ceiling. ml/app/config.py holds the same three numbers for the ML service's own
// /recommend responses - a server test fails if the two copies drift apart.
export const COLLABORATIVE_WEIGHT_FLOOR = 0.1
export const COLLABORATIVE_WEIGHT_CEILING = 0.6
export const COLLABORATIVE_WEIGHT_STEP_PER_INTERACTION = 0.05

// Same arithmetic, in the same order, as _hybrid in ml/app/routers/recommendations.py, so the
// result is bit-identical to what the ML service would have returned for the same inputs.
export function blendHybridScore(
  semanticScore: number,
  collaborativeScore: number,
  interactionCount: number
): RecommendResponse {
  const collaborativeWeight = Math.min(
    COLLABORATIVE_WEIGHT_FLOOR + COLLABORATIVE_WEIGHT_STEP_PER_INTERACTION * interactionCount,
    COLLABORATIVE_WEIGHT_CEILING
  )
  const hybridScore = collaborativeWeight * collaborativeScore + (1 - collaborativeWeight) * semanticScore
  return { semanticScore, collaborativeScore, hybridScore, collaborativeWeight }
}

// Scores many jobs against one user embedding in a single request instead of one HTTP
// round-trip per job - what the job feed calls for every uncached job.
export type RecommendBatchRequest = {
  userId: string
  userEmbedding: number[]
  userInteractionCount: number
  jobs: { jobId: string; jobEmbedding: number[] }[]
}

export type RecommendBatchResult = RecommendResponse & {
  jobId: string
}

export type RecommendBatchResponse = {
  results: RecommendBatchResult[]
}

export type SkillGapRequest = {
  userSkills: string[]
  jobRequiredSkills: string[]
}

// What the ML service's /skill-gap returns: it knows the skills, not which saved jobs need them.
export type SkillGapMlResponse = {
  missingSkills: (Omit<SkillGap, 'jobs' | 'closestUserSkill'> & { closestUserSkill?: string | null })[]
}

// The skill gap report as the server caches it: the ML answer plus the saved jobs per skill.
export type SkillGapResponse = {
  missingSkills: SkillGap[]
}

export type MatchInsightRequest = {
  jobTitle: string
  jobCompany: string
  jobDescription: string
  jobRequiredSkills: string[]
  matchingSkills: string[]
  missingSkills: string[]
  userSkillsText: string
  semanticScore: number
  collaborativeScore: number
  hybridScore: number
}

export type MatchInsightResponse = {
  explanation: string
  // Plain-language, job-specific justifications for semanticScore/collaborativeScore —
  // written for a job seeker, not in the algorithm's own vocabulary.
  skillsReason: string
  activityReason: string
}

// The stored AI text for one match, with the overall score it was written for, so the client can
// tell when the score has moved since.
export type MatchExplanation = MatchInsightResponse & {
  hybridScore: number
}

export type SkillGapInsightRequest = {
  skill: string
  closestUserSkill: string | null
  jobs: Pick<SkillGapJob, 'title' | 'company'>[]
  courses: Pick<Course, 'title' | 'provider'>[]
  userSkillsText: string
}

// Plain-language text for one skill gap, written for a job seeker by Gemini.
export type SkillGapInsightResponse = {
  whyItMatters: string
  headStart: string
  firstStep: string
}

// The stored AI text for one skill on the Skill Gap Report.
export type SkillGapExplanation = SkillGapInsightResponse & {
  skill: string
}

export type SkillMatchResponse = {
  matchingSkills: string[]
  missingSkills: string[]
}

export type JobMatchBreakdown = SkillMatchResponse & {
  semanticScore: number
  collaborativeScore: number
  hybridScore: number
  requiredSkillsCount: number
  interactionCount: number
  collaborativeWeight: number
}

export type ResumeParseRequest = {
  resumeText: string
  email?: string | null
  phone?: string | null
  links?: { label: string; url: string }[]
}

// The subset of UserProfile a resume parse can plausibly populate — no id/userId/
// skillsText/resumeFileName/preferences. The ML service clamps every enum-shaped field
// to these exact unions server-side before a value ever reaches here (see
// ml/app/services/resume_parser.py), so the web client can treat them as trusted.
export type ParsedResumeProfile = {
  headline: string | null
  about: string | null
  careerLevel: CareerLevel | null
  location: string | null
  // Regex-extracted locally in Express and merged over whatever Gemini found — not
  // currently wired into any profile field (UserProfile has no phone/links columns),
  // returned for display and future use (e.g. the cover-letter generator).
  email: string | null
  phone: string | null
  links: { label: string; url: string }[]
  skills: {
    name: string
    category: string | null
    level: SkillLevel | null
    years: number | null
  }[]
  education: {
    school: string
    degree: string | null
    fieldOfStudy: string | null
    startYear: number | null
    endYear: number | null
    description: string | null
  }[]
  experience: {
    title: string
    company: string
    location: string | null
    employmentType: EmploymentType | null
    description: string | null
    startDate: string | null
    endDate: string | null
    current: boolean
  }[]
  certifications: {
    name: string
    issuer: string
    issueDate: string | null
    expirationDate: string | null
    credentialId: string | null
    credentialUrl: string | null
  }[]
  projects: {
    name: string
    description: string
    technologies: string[]
    url: string | null
    startDate: string | null
    endDate: string | null
  }[]
  languages: {
    language: string
    proficiency: LanguageProficiency | null
  }[]
}

// A job description's prose, split at its own headings (real <h2>-style tags, or a
// paragraph that's entirely one bolded phrase — both patterns are common in ATS job
// descriptions). heading is null for the lead-in text before any heading is found — rendered
// as plain paragraphs, not collapsed, since it's the overview a reader should see first.
export type DescriptionSection = {
  heading: string | null
  items: string[]
}

// Everything below used to live in constants/description-categories.ts. It is here because
// this package has no build step: Node loads src/index.ts directly (apps/server on Render),
// and Node cannot resolve an extensionless relative import like './constants/foo'. Keep this
// file free of relative imports.

export type DescriptionCategoryValue =
  | 'overview'
  | 'responsibilities'
  | 'requirements'
  | 'nice-to-have'
  | 'benefits'
  | 'other'

export type DescriptionCategory = {
  value: DescriptionCategoryValue
  label: string
  keywords: string[]
}

// The fixed taxonomy every listing's description is sorted into, in render order. Ingestion
// writes each section under exactly one of these labels and the listing page's accordion
// reads them back through the same keywords, so a posting's own wording ("The Gig", "Perks &
// Stuff") never decides where its text lands. `other` has no keywords: it is where anything
// that matches nothing else goes.
export const DESCRIPTION_CATEGORIES: DescriptionCategory[] = [
  {
    value: 'overview',
    label: 'Overview',
    keywords: ['overview', 'about the role', 'about the company', 'about us', 'who we are', 'the role', 'summary']
  },
  {
    value: 'responsibilities',
    label: 'Responsibilities',
    keywords: ['responsibilit', "what you'll do", 'what you will do', 'duties', 'day-to-day', 'day to day', 'key tasks']
  },
  {
    value: 'requirements',
    label: 'Requirements',
    keywords: [
      'requirement',
      'qualification',
      'must have',
      'must-have',
      "what you'll bring",
      'what you bring',
      'what we need',
      'looking for',
      'skills'
    ]
  },
  {
    value: 'nice-to-have',
    label: 'Nice to have',
    keywords: ['nice to have', 'nice-to-have', 'preferred', 'bonus', 'good to have', 'a plus', 'desirable']
  },
  {
    value: 'benefits',
    label: 'Benefits',
    keywords: ['benefit', 'perk', 'what we offer', 'compensation', 'why join', "what's in it"]
  },
  { value: 'other', label: 'Additional details', keywords: [] }
]

export function findDescriptionCategoryByHeading(heading: string | null): DescriptionCategory | null {
  if (heading === null) return DESCRIPTION_CATEGORIES[0]
  const normalized = heading.toLowerCase().replace(/[’‘]/g, "'")
  return (
    DESCRIPTION_CATEGORIES.find((category) => category.keywords.some((keyword) => normalized.includes(keyword))) ??
    null
  )
}
