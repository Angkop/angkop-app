import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { PreferenceFactor } from '@angkop/shared'
import { computePreferenceFit, type JobFacts, type ProfilePreferences } from './preference-fit'

const NO_FACTS: JobFacts = {
  location: null,
  workSetup: null,
  employmentType: null,
  experienceLevel: null,
  salaryMin: null,
  salaryMax: null,
  salaryCurrency: null,
  salaryPeriod: null
}

const NO_PREFERENCES: NonNullable<ProfilePreferences['preferences']> = {
  preferredLocations: [],
  preferredJobTypes: [],
  workSetup: null,
  minimumSalary: null,
  maximumSalary: null,
  willingToRelocate: false,
  willingToRemote: true
}

function factorScore(
  factor: PreferenceFactor,
  preferences: Partial<typeof NO_PREFERENCES>,
  job: Partial<JobFacts>,
  profile: Partial<ProfilePreferences> = {}
): number | undefined {
  const fit = computePreferenceFit(
    { location: null, careerLevel: null, preferences: { ...NO_PREFERENCES, ...preferences }, ...profile },
    { ...NO_FACTS, ...job }
  )
  return fit?.factors.find((entry) => entry.factor === factor)?.score
}

test('blanks on either side are left out instead of counted against the job', () => {
  assert.equal(computePreferenceFit(null, { ...NO_FACTS, location: 'Cebu City' }), null)
  assert.equal(computePreferenceFit({ location: null, careerLevel: null, preferences: NO_PREFERENCES }, NO_FACTS), null)
})

test('location understands cities, Metro Manila and relocating', () => {
  const cebu = { location: 'Cebu City, Philippines' }
  assert.equal(factorScore('LOCATION', { preferredLocations: ['Cebu'] }, cebu), 1)
  assert.equal(factorScore('LOCATION', { preferredLocations: ['Metro Manila'] }, { location: 'Makati, Philippines' }), 1)
  assert.equal(factorScore('LOCATION', { preferredLocations: ['Parañaque City'] }, { location: 'Paranaque' }), 1)
  assert.equal(factorScore('LOCATION', { preferredLocations: ['Makati'] }, cebu), 0)
  assert.equal(factorScore('LOCATION', { preferredLocations: ['Makati'], willingToRelocate: true }, cebu), 0.7)
  assert.equal(factorScore('LOCATION', {}, cebu, { location: 'Cebu City' }), 1)
  assert.equal(factorScore('LOCATION', { preferredLocations: ['Makati'] }, { ...cebu, workSetup: 'REMOTE' }), undefined)
})

test('work setup and job type', () => {
  assert.equal(factorScore('WORK_SETUP', { workSetup: 'REMOTE' }, { workSetup: 'REMOTE' }), 1)
  assert.equal(factorScore('WORK_SETUP', { workSetup: 'REMOTE' }, { workSetup: 'ONSITE' }), 0)
  assert.equal(factorScore('WORK_SETUP', { willingToRemote: false }, { workSetup: 'REMOTE' }), 0)
  assert.equal(factorScore('JOB_TYPE', { preferredJobTypes: ['FULL_TIME'] }, { employmentType: 'INTERNSHIP' }), 0)
  assert.equal(factorScore('JOB_TYPE', { preferredJobTypes: ['FULL_TIME'] }, { employmentType: 'FULL_TIME' }), 1)
})

test('salary compares monthly pesos and skips other currencies', () => {
  const wants = { minimumSalary: 30_000 }
  const pay = { salaryCurrency: 'PHP', salaryPeriod: 'MONTHLY' as const }
  assert.equal(factorScore('SALARY', wants, { ...pay, salaryMin: 25_000, salaryMax: 35_000 }), 1)
  assert.equal(factorScore('SALARY', wants, { ...pay, salaryMin: 15_000 }), 0)
  assert.equal(factorScore('SALARY', wants, { salaryMin: 480_000, salaryCurrency: 'PHP', salaryPeriod: 'YEARLY' }), 1)
  assert.equal(factorScore('SALARY', wants, { ...pay, salaryMin: 5_000, salaryCurrency: 'USD' }), undefined)
})

test('career level falls off with distance', () => {
  const entry = { careerLevel: 'ENTRY_LEVEL' as const }
  assert.equal(factorScore('CAREER_LEVEL', {}, { experienceLevel: 'ENTRY_LEVEL' }, entry), 1)
  assert.equal(factorScore('CAREER_LEVEL', {}, { experienceLevel: 'JUNIOR' }, entry), 0.6)
  assert.equal(factorScore('CAREER_LEVEL', {}, { experienceLevel: 'MANAGER' }, entry), 0)
})
