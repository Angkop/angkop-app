import { WORKABLE_COMPANIES } from '../ats-companies'
import { employmentTypeFromText, fetchAtsSource, onePage, type AtsPosting } from './ats'
import { isRecord, joinParts, stringOrNull } from './json'
import type { SourceFetchResult } from '../types'

// Workable's public job widget API, the feed behind its embeddable careers widget.
// `details=true` adds each job's description.
function boardUrl(slug: string): string {
  return `https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(slug)}?details=true`
}

export function parseWorkableBoard(body: unknown): AtsPosting[] | null {
  if (!isRecord(body) || !Array.isArray(body.jobs)) return null

  const postings: AtsPosting[] = []
  for (const job of body.jobs) {
    if (!isRecord(job)) continue
    const jobId = stringOrNull(job.shortcode)
    const title = stringOrNull(job.title)
    const url = stringOrNull(job.url) ?? stringOrNull(job.shortlink)
    if (!jobId || !title || !url) continue

    const locations: string[] = []
    if (Array.isArray(job.locations)) {
      for (const location of job.locations) {
        if (!isRecord(location) || location.hidden === true) continue
        const text = joinParts([location.city, location.region, location.country])
        if (text) locations.push(text)
      }
    }
    const topLevel = joinParts([job.city, job.state, job.country])
    if (topLevel && !locations.includes(topLevel)) locations.push(topLevel)

    postings.push({
      jobId,
      title,
      url,
      locations,
      descriptionHtml: stringOrNull(job.description) ?? '',
      workSetup: job.telecommuting === true ? 'REMOTE' : null,
      employmentType: employmentTypeFromText(stringOrNull(job.employment_type))
    })
  }
  return postings
}

export function fetchWorkable(): Promise<SourceFetchResult> {
  return fetchAtsSource({
    ats: 'workable',
    sourceName: 'Workable',
    companies: WORKABLE_COMPANIES,
    pageUrl: boardUrl,
    parsePage: (body) => onePage(parseWorkableBoard(body))
  })
}
