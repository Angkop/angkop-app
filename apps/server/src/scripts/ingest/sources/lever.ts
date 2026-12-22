import { LEVER_COMPANIES } from '../ats-companies'
import { ATS_WORK_SETUP_MAP } from '../constants'
import { employmentTypeFromText, fetchAtsSource, onePage, type AtsPosting } from './ats'
import { isRecord, stringOrNull } from './json'
import type { SourceFetchResult } from '../types'

// Lever Postings API: https://github.com/lever/postings-api
function boardUrl(slug: string): string {
  return `https://api.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`
}

// A Lever description is split across fields: the intro (`description`), headed bullet lists
// (`lists`, whose `content` is bare <li> items) and a closing block (`additional`). They are
// joined back into one document in that order.
function buildDescriptionHtml(job: Record<string, unknown>): string {
  const parts: string[] = []
  const intro = stringOrNull(job.description)
  if (intro) parts.push(intro)
  if (Array.isArray(job.lists)) {
    for (const list of job.lists) {
      if (!isRecord(list)) continue
      const heading = stringOrNull(list.text)
      const content = stringOrNull(list.content)
      if (heading) parts.push(`<h3>${heading}</h3>`)
      if (content) parts.push(`<ul>${content}</ul>`)
    }
  }
  const additional = stringOrNull(job.additional)
  if (additional) parts.push(additional)
  return parts.join('')
}

export function parseLeverBoard(body: unknown): AtsPosting[] | null {
  if (!Array.isArray(body)) return null

  const postings: AtsPosting[] = []
  for (const job of body) {
    if (!isRecord(job)) continue
    const jobId = stringOrNull(job.id)
    const title = stringOrNull(job.text)
    const url = stringOrNull(job.hostedUrl)
    if (!jobId || !title || !url) continue

    const categories = isRecord(job.categories) ? job.categories : {}
    const locations: string[] = []
    if (Array.isArray(categories.allLocations)) {
      for (const value of categories.allLocations) {
        const text = stringOrNull(value)
        if (text) locations.push(text)
      }
    }
    const location = stringOrNull(categories.location)
    if (location && !locations.includes(location)) locations.push(location)
    // Two-letter country code, e.g. "PH".
    const country = stringOrNull(job.country)
    if (country) locations.push(country)

    const workplaceType = stringOrNull(job.workplaceType)
    postings.push({
      jobId,
      title,
      url,
      locations,
      descriptionHtml: buildDescriptionHtml(job),
      workSetup: workplaceType ? (ATS_WORK_SETUP_MAP[workplaceType.toLowerCase()] ?? null) : null,
      employmentType: employmentTypeFromText(stringOrNull(categories.commitment))
    })
  }
  return postings
}

export function fetchLever(): Promise<SourceFetchResult> {
  return fetchAtsSource({
    ats: 'lever',
    sourceName: 'Lever',
    companies: LEVER_COMPANIES,
    pageUrl: boardUrl,
    parsePage: (body) => onePage(parseLeverBoard(body))
  })
}
