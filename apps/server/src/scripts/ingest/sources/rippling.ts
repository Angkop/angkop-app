import { RIPPLING_COMPANIES } from '../ats-companies'
import { fetchAtsSource, onePage, type AtsPosting } from './ats'
import { isRecord, stringOrNull } from './json'
import type { SourceFetchResult } from '../types'

// Rippling's public job board API, the feed behind ats.rippling.com boards. The list has no
// descriptions, so the source fetches one detail document per Philippine job.
const API_BASE = 'https://api.rippling.com/platform/api/ats/v1/board'

function boardUrl(slug: string): string {
  return `${API_BASE}/${encodeURIComponent(slug)}/jobs`
}

function detailUrl(slug: string, jobId: string): string {
  return `${API_BASE}/${encodeURIComponent(slug)}/jobs/${encodeURIComponent(jobId)}`
}

// Rippling's list has no work-setup or employment-type fields; both are detected from the text.
export function parseRipplingBoard(body: unknown): AtsPosting[] | null {
  if (!Array.isArray(body)) return null

  const postings: AtsPosting[] = []
  for (const job of body) {
    if (!isRecord(job)) continue
    const jobId = stringOrNull(job.uuid)
    const title = stringOrNull(job.name)
    const url = stringOrNull(job.url)
    if (!jobId || !title || !url) continue

    const location = isRecord(job.workLocation) ? stringOrNull(job.workLocation.label) : null
    postings.push({
      jobId,
      title,
      url,
      locations: location ? [location] : [],
      descriptionHtml: '',
      workSetup: null,
      employmentType: null
    })
  }
  return postings
}

// The description comes in two parts: the role, then the company blurb. Null when the document isn't
// the shape Rippling normally sends; '' for a job with no description.
export function parseRipplingDetail(body: unknown): string | null {
  if (!isRecord(body) || !isRecord(body.description)) return null
  const parts = [stringOrNull(body.description.role), stringOrNull(body.description.company)]
  return parts.filter((part): part is string => part !== null).join('')
}

export function fetchRippling(): Promise<SourceFetchResult> {
  return fetchAtsSource({
    ats: 'rippling',
    sourceName: 'Rippling',
    companies: RIPPLING_COMPANIES,
    pageUrl: boardUrl,
    parsePage: (body) => onePage(parseRipplingBoard(body)),
    detail: { url: detailUrl, parse: parseRipplingDetail }
  })
}
