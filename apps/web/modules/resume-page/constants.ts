import type { ResumeFormat, ResumeSectionKey } from './types'

export const DEFAULT_RESUME_FORMAT: ResumeFormat = 'chronological'

export const RESUME_FORMATS: { value: ResumeFormat; label: string; description: string }[] = [
  {
    value: 'chronological',
    label: 'Chronological',
    description: 'Work history first, newest to oldest. Best when your experience fits the job.'
  },
  {
    value: 'functional',
    label: 'Functional',
    description: 'Skills and projects first, with a short work history. Best for fresh graduates and career changers.'
  },
  {
    value: 'combination',
    label: 'Combination',
    description: 'Skills first, then your full work history. Best when you have both to show.'
  }
]

// What each format shows, in order. A section with nothing in it is left out, heading included.
export const RESUME_SECTION_ORDER: Record<ResumeFormat, ResumeSectionKey[]> = {
  chronological: ['summary', 'experience', 'education', 'projects', 'certifications', 'skills', 'languages'],
  functional: ['summary', 'skillGroups', 'projects', 'workHistory', 'education', 'certifications', 'languages'],
  combination: ['summary', 'skillGroups', 'experience', 'projects', 'education', 'certifications', 'languages']
}

export const RESUME_SECTION_TITLES: Record<ResumeSectionKey, string> = {
  summary: 'Summary',
  experience: 'Work Experience',
  workHistory: 'Work History',
  education: 'Education',
  projects: 'Projects',
  certifications: 'Certifications',
  skills: 'Skills',
  skillGroups: 'Skills',
  languages: 'Languages'
}

export const UNCATEGORIZED_SKILLS_LABEL = 'Other'

export const RESUME_PAGE_DESCRIPTION = 'Turn your saved profile into a resume. Pick a format, choose what to include, then download it.'
