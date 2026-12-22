import { ASHBY_COMPANIES } from '../ats-companies'
import { ASHBY_EMPLOYMENT_TYPE_MAP, ATS_WORK_SETUP_MAP } from '../constants'
import { fetchAtsSource, onePage, type AtsPosting } from './ats'
import { isRecord, stringOrNull } from './json'
import type { SourceFetchResult } from '../types'

// Ashby public job posting API: https://developers.ashbyhq.com/docs/public-job-posting-api
function boardUrl(slug: string): string {
  return `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(slug)}`
}

// `address.postalAddress.addressCountry`, e.g. "Philippines". Ashby sometimes gives a vague
// `location` ("Remote", "APAC") with the country only here.
function addressCountry(address: unknown): string | null {
  if (!isRecord(address) || !isRecord(address.postalAddress)) return null
  return stringOrNull(address.postalAddress.addressCountry)
}

export function parseAshbyBoard(body: unknown): AtsPosting[] | null {
  if (!isRecord(body) || !Array.isArray(body.jobs)) return null

  const postings: AtsPosting[] = []
  for (const job of body.jobs) {
    if (!isRecord(job)) continue
    // Unlisted postings are hidden from the company's own careers page, so we skip them too.
    if (job.isListed === false) continue
    const jobId = stringOrNull(job.id)
    const title = stringOrNull(job.title)
    const url = stringOrNull(job.jobUrl)
    const descriptionHtml = stringOrNull(job.descriptionHtml)
    if (!jobId || !title || !url || !descriptionHtml) continue

    const locations: string[] = []
    const location = stringOrNull(job.location)
    if (location) locations.push(location)
    const country = addressCountry(job.address)
    if (country) locations.push(country)
    if (Array.isArray(job.secondaryLocations)) {
      for (const secondary of job.secondaryLocations) {
        if (!isRecord(secondary)) continue
        const text = stringOrNull(secondary.location)
        if (text) locations.push(text)
        const secondaryCountry = addressCountry(secondary.address)
        if (secondaryCountry) locations.push(secondaryCountry)
      }
    }

    const workplaceType = stringOrNull(job.workplaceType)
    const employmentType = stringOrNull(job.employmentType)
    postings.push({
      jobId,
      title,
      url,
      locations,
      descriptionHtml,
      workSetup: workplaceType
        ? (ATS_WORK_SETUP_MAP[workplaceType.toLowerCase()] ?? null)
        : job.isRemote === true
          ? 'REMOTE'
          : null,
      employmentType: employmentType ? (ASHBY_EMPLOYMENT_TYPE_MAP[employmentType] ?? null) : null
    })
  }
  return postings
}

export function fetchAshby(): Promise<SourceFetchResult> {
  return fetchAtsSource({
    ats: 'ashby',
    sourceName: 'Ashby',
    companies: ASHBY_COMPANIES,
    pageUrl: boardUrl,
    parsePage: (body) => onePage(parseAshbyBoard(body))
  })
}
