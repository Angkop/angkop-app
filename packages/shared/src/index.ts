export type Platform = 'angkop' | 'external' | 'demo' | 'jobstreet' | 'indeed' | 'linkedin' | 'kalibrr' | 'philjobnet' | 'glassdoor'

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
  // Null when the collaborative model has never seen this user or this job.
  collaborativeScore: number | null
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

// What Gemini writes for one saved job, and what the user can edit.
export type ApplicationDraftContent = {
  coverLetter: string
}

export type ApplicationDraft = ApplicationDraftContent & {
  jobId: string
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

// The numbers behind one match, as blendHybridScore returns them.
export type BlendedScore = {
  semanticScore: number
  // Null when the collaborative model has never seen this user or this job.
  collaborativeScore: number | null
  hybridScore: number
  // Each score's actual share of hybridScore. 0 when that score is null.
  collaborativeWeight: number
  preferenceWeight: number
}

// Just the collaborative half of the score. The server computes the semantic half itself from the
// embeddings it keeps in memory, so only ids go to the ML service, not every job's 384 numbers.
export type CollaborativeBatchRequest = {
  userId: string
  jobIds: string[]
}

export type CollaborativeBatchResponse = {
  // Only the jobs the model was trained on, and only if it knows this user. A job missing from here
  // has no collaborative score, so it is ranked without one.
  scores: Record<string, number>
}

// The collaborative score's share of the hybrid blend grows with the user's interaction count
// up to a ceiling. ml/app/config.py holds the same three numbers for the ML service's own
// /recommend responses - a server test fails if the two copies drift apart.
export const COLLABORATIVE_WEIGHT_FLOOR = 0.1
export const COLLABORATIVE_WEIGHT_CEILING = 0.6
export const COLLABORATIVE_WEIGHT_STEP_PER_INTERACTION = 0.05

// How much of the final score the preference fit carries, when there is anything to compare.
export const PREFERENCE_FIT_WEIGHT = 0.2

// Blends the scores that exist. A null collaborative score (a user or job the model has never
// seen) leaves the semantic score on its own instead of pulling it toward a made-up neutral value;
// a null preference fit leaves the rest untouched. Without a preference fit this is the same
// arithmetic, in the same order, as _hybrid in ml/app/routers/recommendations.py.
export function blendHybridScore(
  semanticScore: number,
  collaborativeScore: number | null,
  interactionCount: number,
  preferenceFit: number | null = null
): BlendedScore {
  const collaborativeShare =
    collaborativeScore === null
      ? 0
      : Math.min(
          COLLABORATIVE_WEIGHT_FLOOR + COLLABORATIVE_WEIGHT_STEP_PER_INTERACTION * interactionCount,
          COLLABORATIVE_WEIGHT_CEILING
        )
  const baseScore = collaborativeShare * (collaborativeScore ?? 0) + (1 - collaborativeShare) * semanticScore
  const preferenceWeight = preferenceFit === null ? 0 : PREFERENCE_FIT_WEIGHT
  return {
    semanticScore,
    collaborativeScore,
    hybridScore: preferenceFit === null ? baseScore : preferenceWeight * preferenceFit + (1 - preferenceWeight) * baseScore,
    collaborativeWeight: collaborativeShare * (1 - preferenceWeight),
    preferenceWeight
  }
}

export type PreferenceFactor = 'LOCATION' | 'WORK_SETUP' | 'JOB_TYPE' | 'SALARY' | 'CAREER_LEVEL'

export const PREFERENCE_FACTOR_LABELS: Record<PreferenceFactor, string> = {
  LOCATION: 'Location',
  WORK_SETUP: 'Work setup',
  JOB_TYPE: 'Job type',
  SALARY: 'Salary',
  CAREER_LEVEL: 'Career level'
}

// How well a job's own facts fit what the user asked for. Holds only the factors both sides state.
export type PreferenceFit = {
  score: number
  factors: { factor: PreferenceFactor; score: number }[]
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
  collaborativeScore: number | null
  preferenceScore: number | null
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

// How much of today's AI allowance a user has left, shared by every AI feature.
export type AiUsage = {
  limit: number
  remaining: number
  // ISO date-time of the next reset.
  resetsAt: string
}

export type SkillMatchResponse = {
  matchingSkills: string[]
  missingSkills: string[]
}

export type JobMatchBreakdown = SkillMatchResponse &
  BlendedScore & {
    requiredSkillsCount: number
    interactionCount: number
    // Null when the profile and the job have no stated fact in common to compare.
    preferenceFit: PreferenceFit | null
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

// One employer's careers board on an ATS.
export type AtsCompany = {
  name: string
  slug: string
  // The board's API works, but its page is a 404 or forwards to the employer's own site, where
  // the browser extension doesn't run. Still ingested, just not linked from the Job Sites page.
  hasNoBoardPage?: true
}

// Employers with Philippine roles on the four job boards the browser extension supports. Slugs
// are maintained like the rest in apps/server/src/scripts/ingest/ats-companies.ts. Board pages
// were last checked 2026-12-29.
export const GREENHOUSE_COMPANIES: AtsCompany[] = [
  { name: '3Cloud', slug: '3cloud', hasNoBoardPage: true },
  { name: 'aCommerce', slug: 'acommerce' },
  { name: 'Agoda', slug: 'agoda' },
  { name: 'Airbnb', slug: 'airbnb', hasNoBoardPage: true },
  { name: 'Apollo.io', slug: 'apolloio', hasNoBoardPage: true },
  { name: 'Auctane', slug: 'auctane', hasNoBoardPage: true },
  { name: 'Bentleys', slug: 'bentleysph' },
  { name: 'Career Team Enterprises', slug: 'cteph' },
  { name: 'Coinbase', slug: 'coinbase', hasNoBoardPage: true },
  { name: 'Dialpad', slug: 'dialpad' },
  { name: 'DoubleVerify', slug: 'doubleverify' },
  { name: 'Encora', slug: 'encora10' },
  { name: 'Eucalyptus', slug: 'eucalyptus' },
  { name: 'Evismart', slug: 'evismart' },
  { name: 'Extenteam', slug: 'extenteam', hasNoBoardPage: true },
  { name: 'Fresh Prints', slug: 'freshprints' },
  { name: 'GitLab', slug: 'gitlab' },
  { name: 'Harbor', slug: 'harborglobal' },
  { name: 'HelloFresh', slug: 'hellofresh', hasNoBoardPage: true },
  { name: 'Inizio Medical', slug: 'iniziomedical' },
  { name: 'iRely', slug: 'irely' },
  { name: 'Karbon', slug: 'karbon' },
  { name: 'Kasa', slug: 'kasa' },
  { name: 'MiQ', slug: 'miqdigital' },
  { name: 'MoneyHero Group', slug: 'moneyherogroup' },
  { name: 'Netskope', slug: 'netskope', hasNoBoardPage: true },
  { name: 'New Era Technology', slug: 'neweratech' },
  { name: 'NICE', slug: 'nice', hasNoBoardPage: true },
  { name: 'Okta', slug: 'okta', hasNoBoardPage: true },
  { name: 'OLIVER', slug: 'oliverseapac' },
  { name: 'Palmetto', slug: 'palmettocleantech' },
  { name: 'Payoneer', slug: 'payoneer', hasNoBoardPage: true },
  { name: 'Remote', slug: 'remotecom' },
  { name: 'Reolink', slug: 'reolink' },
  { name: 'Restaurant Supply', slug: 'restaurantsupply' },
  { name: 'Smartly', slug: 'smartlyio' },
  { name: 'TaxValet', slug: 'taxvalet' },
  { name: 'Thunes', slug: 'thunes', hasNoBoardPage: true },
  { name: 'Workato', slug: 'workato', hasNoBoardPage: true },
  { name: 'Workstream', slug: 'workstream', hasNoBoardPage: true },
  { name: 'Xendit', slug: 'xendit' },
  { name: 'Yext', slug: 'yext' }
]

export const LEVER_COMPANIES: AtsCompany[] = [
  { name: '1840 & Company', slug: '1840&Company', hasNoBoardPage: true },
  { name: 'airSlate', slug: 'airslate' },
  { name: 'Aleph', slug: 'aleph' },
  { name: 'Aprio', slug: 'Aprio' },
  { name: 'Assist World', slug: 'assist-world' },
  { name: 'Betr', slug: 'betr' },
  { name: 'Binance', slug: 'binance' },
  { name: 'CI&T', slug: 'ciandt' },
  { name: 'Coda Payments', slug: 'Coda' },
  { name: 'Coins.ph', slug: 'coins' },
  { name: 'Lalamove', slug: 'lalamove' },
  { name: 'Lamudi', slug: 'lamudi', hasNoBoardPage: true },
  { name: 'Lone Wolf Technologies', slug: 'lwolf' },
  { name: 'Lyra Health', slug: 'lyrahealth' },
  { name: 'Ninja Van', slug: 'ninjavan' },
  { name: 'PayJoy', slug: 'payjoy' },
  { name: 'RISE', slug: 'rise' },
  { name: 'Rocket Partners', slug: 'rocketpartners' },
  { name: 'RWS', slug: 'rws' },
  { name: 'ShopBack', slug: 'shopback-2' },
  { name: 'Snappr', slug: 'snappr' },
  { name: 'Tala', slug: 'tala' },
  { name: 'Welo Global', slug: 'weloglobal' },
  { name: 'Wing Assistant', slug: 'getwingapp' }
]

export const ASHBY_COMPANIES: AtsCompany[] = [
  { name: 'Airwallex', slug: 'airwallex' },
  { name: 'Aphex', slug: 'aphex' },
  { name: 'Ashby', slug: 'ashby' },
  { name: 'BJAK', slug: 'bjakcareer' },
  { name: 'ClickUp', slug: 'clickup' },
  { name: 'Clipboard Health', slug: 'clipboard' },
  { name: 'Cloud Accountant Staffing', slug: 'cas' },
  { name: 'Cursor', slug: 'cursor', hasNoBoardPage: true },
  { name: 'Cygnify', slug: 'cygnify', hasNoBoardPage: true },
  { name: 'Dedale Intelligence', slug: 'dedale-intelligence' },
  { name: 'Delinea', slug: 'delinea' },
  { name: 'Double the Donation', slug: 'double-the-donation' },
  { name: 'Extend Your Team', slug: 'EYT' },
  { name: 'Foundry for Good', slug: 'foundry-for-good' },
  { name: 'G2i', slug: 'g2i' },
  { name: 'Hire Hangar', slug: 'hirehangar' },
  { name: 'Hopper', slug: 'hopper' },
  { name: 'Instructure', slug: 'instructure' },
  { name: 'Kraken', slug: 'kraken.com' },
  { name: 'Lightspeed Commerce', slug: 'lightspeedhq' },
  { name: 'LILT', slug: 'lilt-production' },
  { name: 'MultiplyMii', slug: 'multiplymii' },
  { name: 'Oscilar', slug: 'oscilar' },
  { name: 'Retell AI', slug: 'retell-ai' },
  { name: 'Rundoo', slug: 'rundoo' },
  { name: 'Short Story', slug: 'ShortStory' },
  { name: 'Tarro', slug: 'tarro' },
  { name: 'The Global Talent Co', slug: 'the-global-talent-co' },
  { name: 'Traba', slug: 'traba' },
  { name: 'UpGuard', slug: 'upguard' },
  { name: 'VA4U', slug: 'va4u', hasNoBoardPage: true }
]

export const WORKABLE_COMPANIES: AtsCompany[] = [
  { name: 'AJAIA', slug: 'ajaia' },
  { name: 'Anavah Talent', slug: 'anavah-talent' },
  { name: 'Angkas', slug: 'angkas' },
  { name: 'Arcanys', slug: 'arcanys' },
  { name: 'Autohub Group', slug: 'autohub-group-of-companies-inc' },
  { name: 'BSA Solutions', slug: 'bsa-solutions' },
  { name: 'C9 Staff', slug: 'c9staff' },
  { name: 'Callbox', slug: 'callbox' },
  { name: 'Cloudstaff', slug: 'cloudstaff' },
  { name: 'Core-VA Solutions', slug: 'core-va-solutions' },
  { name: 'CrewBloom', slug: 'crewbloom' },
  { name: 'Cyberbacker', slug: 'cyberbacker' },
  { name: 'Datacom', slug: 'datacom1' },
  { name: 'Emapta', slug: 'emapta' },
  { name: 'Etaily', slug: 'etaily' },
  { name: 'First Circle', slug: 'first-circle' },
  { name: 'First Focus', slug: 'first-focus' },
  { name: 'Gamigo PH', slug: 'mediaandgamesinvest' },
  { name: 'Global Medical Virtual Assistants', slug: 'gmva' },
  { name: 'Global Strategic', slug: 'global-strategic' },
  { name: 'GoTyme Bank', slug: 'gotyme-ph-philippines' },
  { name: 'Hello Rache', slug: 'hello-rache' },
  { name: 'Hire Overseas', slug: 'hire-overseas', hasNoBoardPage: true },
  { name: 'Hireframe', slug: 'hireframe' },
  { name: 'HireHawk', slug: 'hirehawk' },
  { name: 'hosting.com', slug: 'hosting-dot-c-om' },
  { name: 'Human Intelligence', slug: 'humanintelligence' },
  { name: 'Hunt St', slug: 'hunt-st' },
  { name: 'Infinit-O', slug: 'infinit-o' },
  { name: 'ISTA Personnel Solutions', slug: 'ista-2' },
  { name: 'iSupport Worldwide', slug: 'isupport-worldwide' },
  { name: 'Manila Recruitment', slug: 'manilarecruitment' },
  { name: 'MySigrid', slug: 'mysigrid' },
  { name: 'Neostella', slug: 'neostella' },
  { name: 'NeoWork', slug: 'neowork' },
  { name: 'Octal Philippines', slug: 'octal-philippines-inc-4' },
  { name: 'Outsource Access', slug: 'outsource-access' },
  { name: 'Outsourced', slug: 'outsourced' },
  { name: 'Paired', slug: 'pairedrecruiting' },
  { name: 'Pearl Talent', slug: 'pearltalent' },
  { name: 'PenBrothers', slug: 'penbrothers' },
  { name: 'QuickTeam', slug: 'quickteam' },
  { name: 'Remote Philippines', slug: 'remote-philippines' },
  { name: 'Staff4Me', slug: 'staff4me' },
  { name: 'SupportYourApp', slug: 'supportyourapp' },
  { name: 'Tech Firefly', slug: 'techfirefly' },
  { name: 'Telework PH', slug: 'teleworkph' },
  { name: 'Testronic', slug: 'testronic' },
  { name: 'Treantly', slug: 'treantly' },
  { name: 'Trident BPO', slug: 'trident-works' },
  { name: 'Twoconnect', slug: 'twoconnect-careers' },
  { name: 'VBP', slug: 'vbp' },
  { name: 'Virtual Staff 365', slug: 'virtual-staff-365' },
  { name: 'With Intelligence', slug: 'with-intelligence' },
  { name: 'Workforce Optimizer', slug: 'workforceoptimizer' },
  { name: 'Xillium', slug: 'jobsxillium' },
  { name: 'YouTrip', slug: 'youtrip' },
  { name: 'ZigZag Careers', slug: 'zigzag' }
]

export type JobSite = {
  name: string
  // Where every employer's board on this site lives, followed by the employer's slug. The host
  // must be one the extension runs on (apps/extension/manifest.json).
  boardBaseUrl: string
  companies: AtsCompany[]
}

export const JOB_SITES: JobSite[] = [
  { name: 'Greenhouse', boardBaseUrl: 'https://job-boards.greenhouse.io/', companies: GREENHOUSE_COMPANIES },
  { name: 'Lever', boardBaseUrl: 'https://jobs.lever.co/', companies: LEVER_COMPANIES },
  { name: 'Ashby', boardBaseUrl: 'https://jobs.ashbyhq.com/', companies: ASHBY_COMPANIES },
  { name: 'Workable', boardBaseUrl: 'https://apply.workable.com/', companies: WORKABLE_COMPANIES }
]
