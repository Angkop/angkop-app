import { MANATAL_COMPANIES } from '../ats-companies'
import { fetchAtsSource, type AtsPage, type AtsPosting } from './ats'
import { isRecord, joinParts, stringOrNull } from './json'
import type { SourceFetchResult } from '../types'

// Manatal's public careers-page API, the feed its hosted careers pages (careers-page.com) load.
// It serves 20 jobs a page whatever page_size asks for, so big boards take several pages.
function pageUrl(slug: string, page: number): string {
  return `https://www.careers-page.com/api/v1.0/c/${encodeURIComponent(slug)}/jobs/?page_size=100&page=${page + 1}`
}

// Manatal has no work-setup or employment-type fields; both are detected from the text. A job
// with blank location fields can't be placed in the Philippines and is dropped by the filter.
export function parseManatalPage(slug: string, body: unknown): AtsPage | null {
  if (!isRecord(body) || !Array.isArray(body.results)) return null

  const postings: AtsPosting[] = []
  for (const job of body.results) {
    if (!isRecord(job)) continue
    const hash = stringOrNull(job.hash)
    const title = stringOrNull(job.position_name)
    if (!hash || !title) continue

    const locations: string[] = []
    const location = joinParts([job.city, job.state, job.country])
    if (location) locations.push(location)
    const display = stringOrNull(job.location_display)
    if (display && display !== location) locations.push(display)

    postings.push({
      jobId: hash,
      title,
      url: `https://www.careers-page.com/${encodeURIComponent(slug)}/job/${encodeURIComponent(hash)}`,
      locations,
      descriptionHtml: stringOrNull(job.description) ?? '',
      workSetup: null,
      employmentType: null
    })
  }
  return { postings, hasMore: typeof body.next === 'string' && body.next !== '' }
}

export function fetchManatal(): Promise<SourceFetchResult> {
  return fetchAtsSource({
    ats: 'manatal',
    sourceName: 'Manatal',
    companies: MANATAL_COMPANIES,
    pageUrl,
    parsePage: (body, slug) => parseManatalPage(slug, body)
  })
}
