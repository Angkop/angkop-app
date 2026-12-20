import {
  Award,
  Briefcase,
  FolderGit2,
  GraduationCap,
  Languages as LanguagesIcon,
  ListChecks,
  Sparkles,
  Target,
  User
} from 'lucide-react'
import type { ProfileFormValues } from '@/lib/profile-form'

export const STEPS = [
  { id: 'about', icon: User },
  { id: 'skills', icon: ListChecks },
  { id: 'education', icon: GraduationCap },
  { id: 'experience', icon: Briefcase },
  { id: 'certifications', icon: Award },
  { id: 'projects', icon: FolderGit2 },
  { id: 'languages', icon: LanguagesIcon },
  { id: 'preferences', icon: Target },
  { id: 'review', icon: Sparkles }
] as const

// Which form fields each step edits, so Continue can validate just that step and a failed
// save can jump to the step that holds the error.
export const STEP_FIELDS: Record<(typeof STEPS)[number]['id'], (keyof ProfileFormValues)[]> = {
  about: ['headline', 'careerLevel', 'location', 'about'],
  skills: ['skills'],
  education: ['education'],
  experience: ['experience'],
  certifications: ['certifications'],
  projects: ['projects'],
  languages: ['languages'],
  preferences: ['preferences'],
  review: []
}
