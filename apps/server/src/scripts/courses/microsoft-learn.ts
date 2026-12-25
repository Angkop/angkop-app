import * as cheerio from 'cheerio'
import { USER_AGENT } from '../ingest/constants'
import { isRecord, stringOrNull } from '../ingest/sources/json'
import {
  COURSE_FETCH_TIMEOUT_MS,
  MAX_COURSE_DESCRIPTION_LENGTH,
  MICROSOFT_LEARN_CATALOG_URL,
  MICROSOFT_LEARN_PROVIDER
} from './constants'

export type CatalogCourse = {
  provider: string
  externalId: string
  title: string
  description: string | null
  // Always an https link the user can open.
  url: string
  // Null for Microsoft Learn: its icons are generic SVGs, and the web app only loads remote
  // images from YouTube's thumbnail host (apps/web/next.config.ts).
  thumbnail: string | null
  sourceUpdatedAt: string | null
}

// Summaries are HTML fragments ("<p>Learn how ...</p>"); only their text is kept.
function toPlainText(html: string): string {
  return cheerio.load(html).text().replace(/\s+/g, ' ').trim()
}

// The catalog's links carry a tracking parameter (?WT.mc_id=api_CatalogApi); it is dropped so the
// stored link is the course page itself.
export function cleanCourseUrl(raw: string): string | null {
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:') return null
    url.searchParams.delete('WT.mc_id')
    return url.toString()
  } catch {
    return null
  }
}

export function parseMicrosoftLearnCatalog(body: unknown): CatalogCourse[] {
  if (!isRecord(body)) throw new Error('Microsoft Learn answered with an unexpected shape')
  const items = [
    ...(Array.isArray(body.learningPaths) ? body.learningPaths : []),
    ...(Array.isArray(body.courses) ? body.courses : [])
  ]
  const courses: CatalogCourse[] = []
  for (const item of items) {
    if (!isRecord(item)) continue
    const externalId = stringOrNull(item.uid)
    const title = stringOrNull(item.title)
    const rawUrl = stringOrNull(item.url)
    const url = rawUrl ? cleanCourseUrl(rawUrl) : null
    // A course without a link is no use to someone who wants to open it, so it is skipped.
    if (!externalId || !title || !url) continue
    const summary = stringOrNull(item.summary)
    const description = summary ? toPlainText(summary).slice(0, MAX_COURSE_DESCRIPTION_LENGTH) : null
    courses.push({
      provider: MICROSOFT_LEARN_PROVIDER,
      externalId,
      title,
      description: description || null,
      url,
      thumbnail: null,
      sourceUpdatedAt: stringOrNull(item.last_modified)
    })
  }
  return courses
}

export async function fetchMicrosoftLearnCourses(): Promise<CatalogCourse[]> {
  const response = await fetch(MICROSOFT_LEARN_CATALOG_URL, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    signal: AbortSignal.timeout(COURSE_FETCH_TIMEOUT_MS)
  })
  if (!response.ok) throw new Error(`Microsoft Learn responded with status ${response.status}`)
  return parseMicrosoftLearnCatalog(await response.json())
}
