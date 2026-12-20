import type { CareerLevel, EmploymentType, LanguageProficiency, SkillLevel, WorkSetup } from '@angkop/shared'

export const CAREER_LEVELS: CareerLevel[] = [
  'STUDENT',
  'ENTRY_LEVEL',
  'JUNIOR',
  'MID_LEVEL',
  'SENIOR',
  'LEAD',
  'MANAGER'
]

export const WORK_SETUPS: WorkSetup[] = ['REMOTE', 'HYBRID', 'ONSITE']

export const EMPLOYMENT_TYPES: EmploymentType[] = ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP', 'FREELANCE']

export const SKILL_LEVELS: SkillLevel[] = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED']

export const LANGUAGE_PROFICIENCIES: LanguageProficiency[] = ['BASIC', 'CONVERSATIONAL', 'PROFESSIONAL', 'NATIVE']
