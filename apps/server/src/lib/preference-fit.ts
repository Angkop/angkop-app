import type { CareerLevel, EmploymentType, PreferenceFactor, PreferenceFit, SalaryPeriod, WorkSetup } from '@angkop/shared'
import { isPhilippineLocation } from '../scripts/ingest/ph-location'

// The Job columns a preference is compared with.
export type JobFacts = {
  location: string | null
  workSetup: WorkSetup | null
  employmentType: EmploymentType | null
  experienceLevel: CareerLevel | null
  salaryMin: number | null
  salaryMax: number | null
  salaryCurrency: string | null
  salaryPeriod: SalaryPeriod | null
}

export const JOB_FACTS_SELECT = {
  location: true,
  workSetup: true,
  employmentType: true,
  experienceLevel: true,
  salaryMin: true,
  salaryMax: true,
  salaryCurrency: true,
  salaryPeriod: true
} as const

export type ProfilePreferences = {
  location: string | null
  careerLevel: CareerLevel | null
  preferences: {
    preferredLocations: string[]
    preferredJobTypes: EmploymentType[]
    workSetup: WorkSetup | null
    minimumSalary: number | null
    maximumSalary: number | null
    willingToRelocate: boolean
    willingToRemote: boolean
  } | null
}

const RELOCATION_SCORE = 0.7
const ADJACENT_SETUP_SCORE = 0.5
// A job that pays exactly the user's minimum. Reaching their maximum scores 1.
const MINIMUM_SALARY_SCORE = 0.75
// By how many levels apart the job and the user are.
const CAREER_LEVEL_SCORES = [1, 0.6, 0.25]
const CAREER_LEVEL_ORDER: CareerLevel[] = ['STUDENT', 'ENTRY_LEVEL', 'JUNIOR', 'MID_LEVEL', 'SENIOR', 'LEAD', 'MANAGER']

const WORK_DAYS_PER_MONTH = 22
const MONTHLY_FACTORS: Record<SalaryPeriod, number> = {
  HOURLY: 8 * WORK_DAYS_PER_MONTH,
  DAILY: WORK_DAYS_PER_MONTH,
  MONTHLY: 1,
  YEARLY: 1 / 12
}

const METRO_MANILA = [
  'metro manila', 'national capital region', 'ncr', 'manila', 'makati', 'taguig', 'bgc', 'bonifacio global city',
  'quezon city', 'pasig', 'ortigas', 'mandaluyong', 'pasay', 'paranaque', 'alabang', 'muntinlupa', 'las pinas',
  'caloocan', 'marikina', 'san juan', 'valenzuela', 'malabon', 'navotas', 'pateros'
]
const WHOLE_METRO = new Set(['metro manila', 'national capital region', 'ncr'])
const COUNTRY_ONLY = /^(?:(?:the )?philippines|pilipinas|ph)$/

// Lowercase words without accents, so "Parañaque City" and "paranaque" compare equal.
function normalizePlace(place: string): string {
  return place
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

function containsPlace(text: string, place: string): boolean {
  return ` ${text} `.includes(` ${place} `)
}

function isInMetroManila(place: string): boolean {
  return METRO_MANILA.some((name) => containsPlace(place, name))
}

function isSamePlace(wanted: string, jobLocation: string, jobIsPhilippine: boolean): boolean {
  if (COUNTRY_ONLY.test(wanted)) return jobIsPhilippine
  // "Cebu City, Philippines" is about the city, so each comma-separated part would be too loose; the
  // whole place or its first part has to appear in the job's location.
  if (containsPlace(jobLocation, wanted)) return true
  if (WHOLE_METRO.has(wanted)) return isInMetroManila(jobLocation)
  // The job only says "Metro Manila", and the user wants a city in it.
  return [...WHOLE_METRO].some((metro) => containsPlace(jobLocation, metro)) && isInMetroManila(wanted)
}

function scoreLocation(profile: ProfilePreferences, job: JobFacts): number | null {
  // Where a remote job is based doesn't matter; whether it is remote counts under work setup.
  if (!job.location || job.workSetup === 'REMOTE') return null
  const jobLocation = normalizePlace(job.location)
  if (!jobLocation || COUNTRY_ONLY.test(jobLocation)) return null

  const preferred = profile.preferences?.preferredLocations ?? []
  const wanted: string[] = []
  for (const place of preferred.length > 0 ? preferred : [profile.location ?? '']) {
    const [firstPart] = place.split(',')
    const normalized = normalizePlace(firstPart)
    // "Remote" is a work setup, not a place.
    if (normalized && normalized !== 'remote') wanted.push(normalized.replace(/^(?!quezon )(.+) city$/, '$1'))
  }
  if (wanted.length === 0) return null

  const jobIsPhilippine = isPhilippineLocation(job.location)
  if (wanted.some((place) => isSamePlace(place, jobLocation, jobIsPhilippine))) return 1
  return profile.preferences?.willingToRelocate ? RELOCATION_SCORE : 0
}

function scoreWorkSetup({ preferences }: ProfilePreferences, job: JobFacts): number | null {
  if (!preferences || !job.workSetup) return null
  if (preferences.workSetup === job.workSetup) return 1
  if (job.workSetup === 'REMOTE') {
    if (!preferences.willingToRemote) return 0
    return preferences.workSetup === null ? 1 : ADJACENT_SETUP_SCORE
  }
  if (preferences.workSetup === null) return null
  // Hybrid sits between the other two.
  return preferences.workSetup === 'HYBRID' || job.workSetup === 'HYBRID' ? ADJACENT_SETUP_SCORE : 0
}

function scoreJobType({ preferences }: ProfilePreferences, job: JobFacts): number | null {
  if (!preferences || preferences.preferredJobTypes.length === 0 || !job.employmentType) return null
  return preferences.preferredJobTypes.includes(job.employmentType) ? 1 : 0
}

// Salary preferences are monthly pesos. Pay in another currency is skipped: converting it would
// need an exchange rate.
function scoreSalary({ preferences }: ProfilePreferences, job: JobFacts): number | null {
  const offered = job.salaryMax ?? job.salaryMin
  if (!preferences || offered === null || !job.salaryPeriod || job.salaryCurrency !== 'PHP') return null
  const monthly = offered * MONTHLY_FACTORS[job.salaryPeriod]
  const minimum = preferences.minimumSalary || null
  const maximum = preferences.maximumSalary || null

  if (minimum === null) return maximum === null ? null : Math.min(1, monthly / maximum)
  // Falls to 0 at half of the minimum.
  if (monthly < minimum) return MINIMUM_SALARY_SCORE * Math.max(0, (monthly / minimum - 0.5) * 2)
  if (maximum === null || maximum <= minimum || monthly >= maximum) return 1
  return MINIMUM_SALARY_SCORE + (1 - MINIMUM_SALARY_SCORE) * ((monthly - minimum) / (maximum - minimum))
}

function scoreCareerLevel({ careerLevel }: ProfilePreferences, job: JobFacts): number | null {
  if (!careerLevel || !job.experienceLevel) return null
  const distance = Math.abs(CAREER_LEVEL_ORDER.indexOf(careerLevel) - CAREER_LEVEL_ORDER.indexOf(job.experienceLevel))
  return CAREER_LEVEL_SCORES[distance] ?? 0
}

const FACTOR_SCORERS: [PreferenceFactor, (profile: ProfilePreferences, job: JobFacts) => number | null][] = [
  ['LOCATION', scoreLocation],
  ['WORK_SETUP', scoreWorkSetup],
  ['JOB_TYPE', scoreJobType],
  ['SALARY', scoreSalary],
  ['CAREER_LEVEL', scoreCareerLevel]
]

// The average of every factor that both the profile and the job state. A blank on either side is
// left out instead of counted against the job, and null means there was nothing to compare.
export function computePreferenceFit(profile: ProfilePreferences | null, job: JobFacts): PreferenceFit | null {
  if (!profile) return null
  const factors: PreferenceFit['factors'] = []
  let sum = 0
  for (const [factor, scorer] of FACTOR_SCORERS) {
    const score = scorer(profile, job)
    if (score === null) continue
    factors.push({ factor, score })
    sum += score
  }
  return factors.length === 0 ? null : { score: sum / factors.length, factors }
}
