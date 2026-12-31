export const typeDefs = `#graphql
  type Job {
    id: ID!
    platformJobId: String!
    platform: String!
    title: String!
    company: String!
    description: String!
    requiredSkills: [String!]!
    url: String!
    sourceName: String
  }

  type JobMatch {
    job: Job!
    semanticScore: Float!
    # Null when the collaborative model has never seen this user or this job.
    collaborativeScore: Float
    hybridScore: Float!
    # Required skills not listed on the user's profile (exact name match, case-insensitive).
    missingSkillCount: Int!
  }

  type JobMatchPage {
    items: [JobMatch!]!
    # Count after search is applied — drives the pagination controls for whatever subset
    # is currently being viewed.
    total: Int!
    # Always computed over every match regardless of search/paging, so dashboard stats
    # don't change just because the client asked for a smaller page or a filtered search.
    strongMatchCount: Int!
  }

  type Course {
    title: String!
    provider: String!
    url: String!
    thumbnail: String
    description: String
  }

  type SkillGapJob {
    id: ID!
    title: String!
    company: String!
  }

  type SkillGapJobSummary {
    id: ID!
    title: String!
    company: String!
    gapCount: Int!
  }

  type SkillGap {
    skill: String!
    # 1 - similarity to the user's closest skill: higher means further from anything they know.
    confidence: Float!
    # The user's own skill that came closest in meaning, or null when they have no skills.
    closestUserSkill: String
    # The saved jobs that require this skill, newest saved first.
    jobs: [SkillGapJob!]!
    courses: [Course!]!
  }

  # The AI explanation for one skill on the Skill Gap Report, written only on request.
  type SkillGapExplanation {
    skill: String!
    whyItMatters: String!
    headStart: String!
    firstStep: String!
  }

  enum SkillGapSort {
    # Needed by the most saved jobs first.
    MOST_NEEDED
    # Furthest from the user's own skills first.
    LEAST_FAMILIAR
  }

  type SkillGapPage {
    items: [SkillGap!]!
    total: Int!
    # Courses across every gap that matches the filter, not just this page.
    courseCount: Int!
    # Every saved job with at least one gap, regardless of the filter.
    jobs: [SkillGapJobSummary!]!
  }

  enum PreferenceFactor {
    LOCATION
    WORK_SETUP
    JOB_TYPE
    SALARY
    CAREER_LEVEL
  }

  type PreferenceFactorScore {
    factor: PreferenceFactor!
    score: Float!
  }

  type PreferenceFit {
    # The average of the factors below.
    score: Float!
    # Only what both the profile and the job state.
    factors: [PreferenceFactorScore!]!
  }

  type JobMatchBreakdown {
    semanticScore: Float!
    # Null when the collaborative model has never seen this user or this job.
    collaborativeScore: Float
    # Null when the profile and the job have nothing in common to compare.
    preferenceFit: PreferenceFit
    hybridScore: Float!
    requiredSkillsCount: Int!
    interactionCount: Int!
    # Each score's share of hybridScore, 0 when that score is null.
    collaborativeWeight: Float!
    preferenceWeight: Float!
    matchingSkills: [String!]!
    missingSkills: [String!]!
  }

  type MatchExplanation {
    hybridScore: Float!
    skillsReason: String!
    activityReason: String!
    explanation: String!
  }

  enum ApplicationStatus {
    PENDING
    APPLIED
    AWAITING_INTERVIEW
    ONGOING_INTERVIEW
    INTERVIEWED
    SUCCESSFUL
    UNSUCCESSFUL
  }

  type SavedJob {
    id: ID!
    job: Job!
    status: ApplicationStatus!
    tags: [String!]!
    interviewDate: String
    createdAt: String!
    # Last change to the status, tags or interview date.
    updatedAt: String!
    hybridScore: Float!
  }

  # The AI-written cover letter for one saved job. The user edits it and uses it themselves.
  type ApplicationDraft {
    jobId: ID!
    coverLetter: String!
    updatedAt: String!
  }

  # What the Applications page's "Up next" panel shows.
  type SavedJobsUpNext {
    # Interview dates from today on, soonest first.
    upcomingInterviews: [SavedJob!]!
    # Pending or Applied with no change in STALE_SAVED_JOB_DAYS days, oldest first.
    needsAttention: [SavedJob!]!
  }

  enum SavedJobSortField {
    SAVED_AT
    INTERVIEW_DATE
  }

  enum SortDirection {
    ASC
    DESC
  }

  type SavedJobPage {
    items: [SavedJob!]!
    total: Int!
  }

  # Aggregate counts across every saved job, independent of the current page/status
  # filter — what the Applications page's stats row shows.
  type SavedJobStatusCount {
    status: ApplicationStatus!
    count: Int!
  }

  type SavedJobStats {
    total: Int!
    inProgress: Int!
    upcomingInterviews: Int!
    successful: Int!
    # One entry per status in pipeline order, zero-filled — the dashboard's pipeline strip.
    statusCounts: [SavedJobStatusCount!]!
  }

  # Only what a History row shows: never the description or the embedding.
  type InteractionHistoryJob {
    id: ID!
    title: String!
    company: String!
  }

  type InteractionHistoryItem {
    id: ID!
    # One of view, save, apply, dismiss.
    eventType: String!
    createdAt: String!
    job: InteractionHistoryJob!
  }

  type InteractionHistoryPage {
    items: [InteractionHistoryItem!]!
    # Count after the eventType filter, for the pagination controls.
    total: Int!
  }

  type JourneyMilestone {
    # JOINED, PROFILE_COMPLETED, FIRST_VIEW, FIRST_SAVE, FIRST_APPLY, FIRST_DISMISS or FIRST_SKILL_GAP.
    kind: String!
    date: String!
  }

  type JourneyEventCount {
    eventType: String!
    count: Int!
  }

  type Journey {
    # Oldest first. A milestone the user hasn't reached yet is left out.
    milestones: [JourneyMilestone!]!
    # One entry per event type, zero-filled.
    eventCounts: [JourneyEventCount!]!
    # Distinct skills ever flagged as a gap for a saved job.
    skillGapsFlagged: Int!
    # Of those, how many are now on the user's profile.
    skillGapsClosed: Int!
  }

  type SavedCourse {
    id: ID!
    title: String!
    provider: String!
    url: String!
  }

  enum CareerLevel {
    STUDENT
    ENTRY_LEVEL
    JUNIOR
    MID_LEVEL
    SENIOR
    LEAD
    MANAGER
  }

  enum WorkSetup {
    REMOTE
    HYBRID
    ONSITE
  }

  enum EmploymentType {
    FULL_TIME
    PART_TIME
    CONTRACT
    INTERNSHIP
    FREELANCE
  }

  enum SkillLevel {
    BEGINNER
    INTERMEDIATE
    ADVANCED
  }

  enum LanguageProficiency {
    BASIC
    CONVERSATIONAL
    PROFESSIONAL
    NATIVE
  }

  type ProfileSkill {
    name: String!
    category: String
    level: SkillLevel
    years: Float
  }

  type Education {
    school: String!
    degree: String
    fieldOfStudy: String
    startYear: Int
    endYear: Int
    description: String
  }

  type WorkExperience {
    title: String!
    company: String!
    location: String
    employmentType: EmploymentType
    description: String
    startDate: String!
    endDate: String
    current: Boolean!
  }

  type Certification {
    name: String!
    issuer: String!
    issueDate: String
    expirationDate: String
    credentialId: String
    credentialUrl: String
  }

  type Project {
    name: String!
    description: String!
    technologies: [String!]!
    url: String
    startDate: String
    endDate: String
  }

  type Language {
    language: String!
    proficiency: LanguageProficiency
  }

  type UserPreference {
    desiredRoles: [String!]!
    preferredLocations: [String!]!
    preferredJobTypes: [EmploymentType!]!
    preferredIndustries: [String!]!
    workSetup: WorkSetup
    minimumSalary: Float
    maximumSalary: Float
    willingToRelocate: Boolean!
    willingToRemote: Boolean!
  }

  type UserProfile {
    id: ID!
    headline: String
    about: String
    skills: [ProfileSkill!]!
    skillsText: String!
    careerLevel: CareerLevel
    location: String
    resumeFileName: String
    education: [Education!]!
    experience: [WorkExperience!]!
    certifications: [Certification!]!
    projects: [Project!]!
    languages: [Language!]!
    preferences: UserPreference
  }

  type Me {
    id: ID!
    email: String!
    name: String
    profile: UserProfile
  }

  type AiUsage {
    limit: Int!
    remaining: Int!
    resetsAt: String!
  }

  type Query {
    me: Me!
    # The user's AI uses left today, or null for an account with no daily limit.
    aiUsage: AiUsage
    jobMatches(page: Int, pageSize: Int, search: String, skill: String): JobMatchPage!
    jobMatchBreakdown(jobId: ID!): JobMatchBreakdown!
    # The stored explanation, or null. Never calls Gemini.
    jobMatchExplanation(jobId: ID!): MatchExplanation
    # Sorted LEAST_FAMILIAR unless sortBy says otherwise. jobId keeps only the gaps that saved job needs.
    skillGaps(page: Int, pageSize: Int, sortBy: SkillGapSort, jobId: ID): SkillGapPage!
    # One skill from the report, or null when it isn't a gap (any more).
    skillGap(skill: String!): SkillGap
    # The stored explanations for these skills that still match the report. Never calls Gemini.
    skillGapExplanations(skills: [String!]!): [SkillGapExplanation!]!
    savedJobCount: Int!
    appliedJobCount: Int!
    savedJobIds: [ID!]!
    # Newest saved first unless sortBy says otherwise. Jobs without an interview date sort last.
    savedJobs(
      page: Int
      pageSize: Int
      status: ApplicationStatus
      # Any of these statuses: one board column covers several. Ignored when status is given.
      statuses: [ApplicationStatus!]
      # Matches the job title or company, case-insensitive.
      search: String
      sortBy: SavedJobSortField
      sortDirection: SortDirection
    ): SavedJobPage!
    savedJobStats: SavedJobStats!
    savedJobsUpNext(limit: Int): SavedJobsUpNext!
    # One saved job by its job id, or null if it isn't saved. For the Applications page's sheet.
    savedJob(jobId: ID!): SavedJob
    # The stored draft, or null. Never calls Gemini.
    applicationDraft(jobId: ID!): ApplicationDraft
    savedCourses: [SavedCourse!]!
    interactionHistory(page: Int, pageSize: Int, eventType: String): InteractionHistoryPage!
    journey: Journey!
  }

  input ProfileSkillInput {
    name: String!
    category: String
    level: SkillLevel
    years: Float
  }

  input EducationInput {
    school: String!
    degree: String
    fieldOfStudy: String
    startYear: Int
    endYear: Int
    description: String
  }

  input WorkExperienceInput {
    title: String!
    company: String!
    location: String
    employmentType: EmploymentType
    description: String
    startDate: String!
    endDate: String
    current: Boolean
  }

  input CertificationInput {
    name: String!
    issuer: String!
    issueDate: String
    expirationDate: String
    credentialId: String
    credentialUrl: String
  }

  input ProjectInput {
    name: String!
    description: String!
    technologies: [String!]!
    url: String
    startDate: String
    endDate: String
  }

  input LanguageInput {
    language: String!
    proficiency: LanguageProficiency
  }

  input UserPreferenceInput {
    desiredRoles: [String!]!
    preferredLocations: [String!]!
    preferredJobTypes: [EmploymentType!]!
    preferredIndustries: [String!]!
    workSetup: WorkSetup
    minimumSalary: Float
    maximumSalary: Float
    willingToRelocate: Boolean!
    willingToRemote: Boolean!
  }

  input ApplicationDraftInput {
    coverLetter: String!
  }

  input CompleteOnboardingInput {
    headline: String
    about: String
    location: String
    careerLevel: CareerLevel
    resumeFileName: String
    skills: [ProfileSkillInput!]!
    education: [EducationInput!]!
    experience: [WorkExperienceInput!]!
    certifications: [CertificationInput!]!
    projects: [ProjectInput!]!
    languages: [LanguageInput!]!
    preferences: UserPreferenceInput!
  }

  type Mutation {
    completeOnboarding(input: CompleteOnboardingInput!): UserProfile!
    explainJobMatch(jobId: ID!): MatchExplanation!
    # Calls Gemini unless a stored explanation still matches the skill's gap.
    explainSkillGap(skill: String!): SkillGapExplanation!
    logInteraction(jobId: ID!, eventType: String!): Boolean!
    saveJob(jobId: ID!): SavedJob!
    unsaveJob(jobId: ID!): Boolean!
    updateSavedJobStatus(jobId: ID!, status: ApplicationStatus!): SavedJob!
    setSavedJobInterviewDate(jobId: ID!, interviewDate: String): SavedJob!
    addSavedJobTag(jobId: ID!, tag: String!): SavedJob!
    removeSavedJobTag(jobId: ID!, tag: String!): SavedJob!
    # Calls Gemini and replaces any stored draft for this saved job.
    generateApplicationDraft(jobId: ID!): ApplicationDraft!
    # Keeps the user's edits.
    saveApplicationDraft(jobId: ID!, input: ApplicationDraftInput!): ApplicationDraft!
    saveCourse(title: String!, provider: String!, url: String!): SavedCourse!
    unsaveCourse(url: String!): Boolean!
  }
`
