import type { SalaryPeriod, WorkSetup } from '@prisma/client'
import { INTERNATIONAL_MAX_FETCH, USER_AGENT } from '../constants'
import { buildDescriptionSections, flattenSections } from '../description-sections'
import { fetchWithTimeout } from '../http'
import type { SourceFetchResult } from '../types'

export async function fetchRemoteOk(): Promise<SourceFetchResult> {
  const response = await fetchWithTimeout('https://remoteok.com/api', {
    headers: { 'User-Agent': USER_AGENT }
  })
  if (!response.ok) throw new Error(`RemoteOK responded with status ${response.status}`)
  const raw = (await response.json()) as Array<Record<string, unknown>>

  const entries = raw
    .filter((entry): entry is Record<string, unknown> & { id: string; position: string } =>
      typeof entry.id === 'string' && typeof entry.position === 'string'
    )
  const listings = entries
    .slice(0, INTERNATIONAL_MAX_FETCH)
    .map((job) => {
      const descriptionSections = buildDescriptionSections(typeof job.description === 'string' ? job.description : '')
      const hasSalary =
        (typeof job.salary_min === 'number' && job.salary_min > 0) ||
        (typeof job.salary_max === 'number' && job.salary_max > 0)
      return {
        id: `angkop-remoteok-${job.id}`,
        title: job.position,
        company: typeof job.company === 'string' ? job.company : 'Unknown Company',
        description: flattenSections(descriptionSections),
        descriptionSections,
        requiredSkills: Array.isArray(job.tags) ? (job.tags as unknown[]).filter((t): t is string => typeof t === 'string').slice(0, 8) : [],
        sourceName: 'RemoteOK',
        sourceUrl: typeof job.url === 'string' ? job.url : `https://remoteok.com/remote-jobs/${job.id}`,
        location: typeof job.location === 'string' && job.location.trim() ? job.location.trim() : null,
        // RemoteOK reports 0 for "not disclosed", not an actual $0 salary.
        salaryMin: typeof job.salary_min === 'number' && job.salary_min > 0 ? job.salary_min : null,
        salaryMax: typeof job.salary_max === 'number' && job.salary_max > 0 ? job.salary_max : null,
        // RemoteOK quotes its salaries in USD per year.
        salaryCurrency: hasSalary ? 'USD' : null,
        salaryPeriod: hasSalary ? ('YEARLY' as SalaryPeriod) : null,
        // Every RemoteOK listing is, by definition of the platform, a remote job.
        workSetup: 'REMOTE' as WorkSetup,
        // RemoteOK's API has no employment-type field.
        employmentType: null
      }
    })

  // One request returns RemoteOK's whole feed, so it is complete unless INTERNATIONAL_MAX_FETCH cut it.
  return { listings, complete: entries.length <= INTERNATIONAL_MAX_FETCH, capped: entries.length > INTERNATIONAL_MAX_FETCH }
}
