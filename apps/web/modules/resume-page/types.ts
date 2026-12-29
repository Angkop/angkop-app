export type ResumeFormat = 'chronological' | 'functional' | 'combination'

export type ResumeSectionKey =
  | 'summary'
  | 'experience'
  | 'workHistory'
  | 'education'
  | 'projects'
  | 'certifications'
  | 'skills'
  | 'skillGroups'
  | 'languages'

export type ResumeEntry = {
  title: string
  subtitle: string
  period: string
  description: string
  link: string
}

export type ResumeSkillGroup = {
  category: string
  skills: string[]
}

// The profile, cleaned and put in reading order. Every format is drawn from this same object, so
// switching format never changes or drops what the user entered.
export type ResumeContent = {
  name: string
  headline: string
  contact: string[]
  summary: string
  experience: ResumeEntry[]
  education: ResumeEntry[]
  projects: ResumeEntry[]
  certifications: ResumeEntry[]
  skills: string[]
  skillGroups: ResumeSkillGroup[]
  languages: string[]
  // True when the profile has characters the resume font can't print, such as emoji.
  hasOmittedCharacters: boolean
}

// Hex colors read from the app's design tokens (see lib/resume-colors.ts).
export type ResumeColors = {
  text: string
  muted: string
  accent: string
  line: string
  paper: string
}
