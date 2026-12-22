import * as cheerio from 'cheerio'
import { TEAMTAILOR_COMPANIES } from '../ats-companies'
import { ATS_WORK_SETUP_MAP } from '../constants'
import { fetchAtsSource, type AtsPage, type AtsPosting } from './ats'
import { joinParts } from './json'
import type { SourceFetchResult } from '../types'

// Teamtailor's public jobs RSS feed: https://docs.teamtailor.com (Career site → RSS feed).
const PAGE_SIZE = 100

function pageUrl(slug: string, page: number): string {
  return `https://${encodeURIComponent(slug)}.teamtailor.com/jobs.rss?offset=${page * PAGE_SIZE}&per_page=${PAGE_SIZE}`
}

// The feed has no employment-type field; it is detected from the text.
export function parseTeamtailorPage(body: unknown): AtsPage | null {
  if (typeof body !== 'string' || !/<rss[\s>]/.test(body) || !body.includes('<channel>')) return null
  const $ = cheerio.load(body, { xml: true })

  const items = $('item').toArray()
  const postings: AtsPosting[] = []
  for (const element of items) {
    const item = $(element)
    const title = item.children('title').text().trim()
    const url = item.children('link').text().trim()
    const jobId = item.children('guid').text().trim()
    if (!title || !url || !jobId) continue

    const locations: string[] = []
    item.find('tt\\:location').each((_, node) => {
      const location = $(node)
      const text =
        joinParts([location.children('tt\\:city').text(), location.children('tt\\:country').text()]) ??
        joinParts([location.children('tt\\:name').text()])
      if (text && !locations.includes(text)) locations.push(text)
    })

    const remoteStatus = item.children('remoteStatus').text().trim().toLowerCase()
    postings.push({
      jobId,
      title,
      url,
      locations,
      // `<description>` holds the posting's HTML, entity-escaped; .text() unescapes it.
      descriptionHtml: item.children('description').text(),
      workSetup: ATS_WORK_SETUP_MAP[remoteStatus] ?? null,
      employmentType: null
    })
  }
  // A full page means there may be more.
  return { postings, hasMore: items.length === PAGE_SIZE }
}

export function fetchTeamtailor(): Promise<SourceFetchResult> {
  return fetchAtsSource({
    ats: 'teamtailor',
    sourceName: 'Teamtailor',
    companies: TEAMTAILOR_COMPANIES,
    pageUrl,
    responseType: 'text',
    parsePage: (body) => parseTeamtailorPage(body)
  })
}
