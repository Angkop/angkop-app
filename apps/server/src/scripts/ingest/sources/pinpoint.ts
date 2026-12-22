import { PINPOINT_COMPANIES } from '../ats-companies'
import { ATS_WORK_SETUP_MAP } from '../constants'
import { employmentTypeFromText, fetchAtsSource, onePage, type AtsPosting } from './ats'
import { isRecord, joinParts, stringOrNull } from './json'
import type { SourceFetchResult } from '../types'

// Pinpoint's public job board JSON feed.
function boardUrl(slug: string): string {
  return `https://${encodeURIComponent(slug)}.pinpointhq.com/postings.json`
}

// Pinpoint splits a posting into headed blocks; each is added under its own heading.
const DESCRIPTION_BLOCKS: Array<{ body: string; header: string | null }> = [
  { body: 'description', header: null },
  { body: 'key_responsibilities', header: 'key_responsibilities_header' },
  { body: 'skills_knowledge_expertise', header: 'skills_knowledge_expertise_header' },
  { body: 'benefits', header: 'benefits_header' }
]

function buildDescriptionHtml(job: Record<string, unknown>): string {
  const parts: string[] = []
  for (const block of DESCRIPTION_BLOCKS) {
    const body = stringOrNull(job[block.body])
    if (!body) continue
    const header = block.header ? stringOrNull(job[block.header]) : null
    if (header) parts.push(`<h3>${header}</h3>`)
    parts.push(body)
  }
  return parts.join('')
}

export function parsePinpointBoard(body: unknown): AtsPosting[] | null {
  if (!isRecord(body) || !Array.isArray(body.data)) return null

  const postings: AtsPosting[] = []
  for (const job of body.data) {
    if (!isRecord(job)) continue
    const jobId = stringOrNull(job.id) ?? (typeof job.id === 'number' ? String(job.id) : null)
    const title = stringOrNull(job.title)
    const url = stringOrNull(job.url)
    if (!jobId || !title || !url) continue

    const locations: string[] = []
    if (isRecord(job.location)) {
      const name = stringOrNull(job.location.name)
      if (name) locations.push(name)
      const parts = joinParts([job.location.city, job.location.province])
      if (parts && parts !== name) locations.push(parts)
    }

    const workplaceType = stringOrNull(job.workplace_type)
    postings.push({
      jobId,
      title,
      url,
      locations,
      descriptionHtml: buildDescriptionHtml(job),
      workSetup: workplaceType ? (ATS_WORK_SETUP_MAP[workplaceType.toLowerCase()] ?? null) : null,
      employmentType: employmentTypeFromText(stringOrNull(job.employment_type))
    })
  }
  return postings
}

export function fetchPinpoint(): Promise<SourceFetchResult> {
  return fetchAtsSource({
    ats: 'pinpoint',
    sourceName: 'Pinpoint',
    companies: PINPOINT_COMPANIES,
    pageUrl: boardUrl,
    parsePage: (body) => onePage(parsePinpointBoard(body))
  })
}
