import * as cheerio from 'cheerio'
import { GREENHOUSE_COMPANIES } from '../ats-companies'
import { fetchAtsSource, onePage, type AtsPosting } from './ats'
import { isRecord, stringOrNull } from './json'
import type { SourceFetchResult } from '../types'

// Greenhouse Job Board API: https://developers.greenhouse.io/job-board.html
// `content=true` adds each job's description; without it the list has titles only.
function boardUrl(slug: string): string {
  return `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs?content=true`
}

// `content` arrives HTML-escaped ("&lt;p&gt;..."). Parsing it once turns it back into markup,
// which the description parser then reads like any other source's HTML.
function unescapeHtml(escaped: string): string {
  return cheerio.load(escaped, null, false).text()
}

// Greenhouse has no work-setup or employment-type fields; both are detected from the text.
export function parseGreenhouseBoard(body: unknown): AtsPosting[] | null {
  if (!isRecord(body) || !Array.isArray(body.jobs)) return null

  const postings: AtsPosting[] = []
  for (const job of body.jobs) {
    if (!isRecord(job)) continue
    const title = stringOrNull(job.title)
    const url = stringOrNull(job.absolute_url)
    const content = stringOrNull(job.content)
    if ((typeof job.id !== 'number' && typeof job.id !== 'string') || !title || !url || !content) continue

    const locations: string[] = []
    const location = isRecord(job.location) ? stringOrNull(job.location.name) : null
    if (location) locations.push(location)
    if (Array.isArray(job.offices)) {
      for (const office of job.offices) {
        if (!isRecord(office)) continue
        for (const value of [office.location, office.name]) {
          const text = stringOrNull(value)
          if (text) locations.push(text)
        }
      }
    }

    postings.push({
      jobId: String(job.id),
      title,
      url,
      locations,
      descriptionHtml: unescapeHtml(content),
      workSetup: null,
      employmentType: null
    })
  }
  return postings
}

export function fetchGreenhouse(): Promise<SourceFetchResult> {
  return fetchAtsSource({
    ats: 'greenhouse',
    sourceName: 'Greenhouse',
    companies: GREENHOUSE_COMPANIES,
    pageUrl: boardUrl,
    parsePage: (body) => onePage(parseGreenhouseBoard(body))
  })
}
