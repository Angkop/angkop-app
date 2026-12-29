import { BAMBOOHR_COMPANIES } from '../ats-companies'
import { employmentTypeFromText, fetchAtsSource, onePage, type AtsPosting } from './ats'
import { isRecord, joinParts, stringOrNull } from './json'
import type { SourceFetchResult } from '../types'

// BambooHR's public careers-site feeds: the job list, and one detail document per job (the list
// has no descriptions, so the source fetches the detail for each Philippine job).
function boardUrl(slug: string): string {
  return `https://${encodeURIComponent(slug)}.bamboohr.com/careers/list`
}

function detailUrl(slug: string, jobId: string): string {
  return `https://${encodeURIComponent(slug)}.bamboohr.com/careers/${encodeURIComponent(jobId)}/detail`
}

export function parseBambooHrBoard(slug: string, body: unknown): AtsPosting[] | null {
  if (!isRecord(body) || !Array.isArray(body.result)) return null

  const postings: AtsPosting[] = []
  for (const job of body.result) {
    if (!isRecord(job)) continue
    const jobId = stringOrNull(job.id) ?? (typeof job.id === 'number' ? String(job.id) : null)
    const title = stringOrNull(job.jobOpeningName)
    if (!jobId || !title) continue

    // `location` is the office's city and state; `atsLocation` sometimes carries the country.
    const locations: string[] = []
    const ats = isRecord(job.atsLocation) ? job.atsLocation : {}
    const office = isRecord(job.location) ? job.location : {}
    for (const text of [
      joinParts([ats.city, ats.state ?? ats.province, ats.country]),
      joinParts([office.city, office.state])
    ]) {
      if (text && !locations.includes(text)) locations.push(text)
    }

    postings.push({
      jobId,
      title,
      url: `https://${encodeURIComponent(slug)}.bamboohr.com/careers/${encodeURIComponent(jobId)}`,
      locations,
      descriptionHtml: '',
      workSetup: job.isRemote === true ? 'REMOTE' : null,
      employmentType: employmentTypeFromText(stringOrNull(job.employmentStatusLabel))
    })
  }
  return postings
}

// Null when the document isn't the shape BambooHR normally sends; '' for a job with no description.
export function parseBambooHrDetail(body: unknown): string | null {
  if (!isRecord(body) || !isRecord(body.result) || !isRecord(body.result.jobOpening)) return null
  if (!('description' in body.result.jobOpening)) return null
  return stringOrNull(body.result.jobOpening.description) ?? ''
}

export function fetchBambooHr(): Promise<SourceFetchResult> {
  return fetchAtsSource({
    ats: 'bamboohr',
    sourceName: 'BambooHR',
    companies: BAMBOOHR_COMPANIES,
    pageUrl: boardUrl,
    parsePage: (body, slug) => onePage(parseBambooHrBoard(slug, body)),
    detail: { url: detailUrl, parse: parseBambooHrDetail }
  })
}
