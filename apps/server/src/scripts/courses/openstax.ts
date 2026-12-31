import { catalogThumbnail } from '../../lib/course-thumbnail'
import { isRecord, stringOrNull } from '../ingest/sources/json'
import { OPENSTAX_BOOKS_URL, OPENSTAX_IMAGE_HOST, OPENSTAX_PROVIDER } from './constants'
import { fetchCatalog } from './http'
import { cleanCourseUrl, toPlainDescription } from './text'
import type { CatalogCourse } from './types'

// Live English books only (OpenStax also lists retired books and Spanish editions). The subjects
// ("Business", "Nursing") lead the description so they weigh in the match.
export function parseOpenStaxBooks(body: unknown): CatalogCourse[] {
  if (!isRecord(body) || !Array.isArray(body.items)) throw new Error('OpenStax answered with an unexpected shape')
  const courses: CatalogCourse[] = []
  for (const item of body.items) {
    if (!isRecord(item) || item.book_state !== 'live') continue
    const meta = isRecord(item.meta) ? item.meta : {}
    if (meta.locale !== 'en') continue
    const title = stringOrNull(item.title)
    const rawUrl = stringOrNull(meta.html_url)
    const url = rawUrl ? cleanCourseUrl(rawUrl) : null
    const id = typeof item.id === 'number' ? String(item.id) : null
    if (!title || !url || !id) continue
    const subjects = Array.isArray(item.book_subjects)
      ? item.book_subjects.map((subject) => (isRecord(subject) ? stringOrNull(subject.subject_name) : null))
      : []
    const subjectText = subjects.filter((subject): subject is string => subject !== null).join(', ')
    const description = toPlainDescription(stringOrNull(item.description))
    courses.push({
      provider: OPENSTAX_PROVIDER,
      externalId: id,
      title: `${title} (free textbook)`,
      description: [subjectText, description].filter(Boolean).join('. ') || null,
      url,
      thumbnail: catalogThumbnail(stringOrNull(item.cover_url), OPENSTAX_IMAGE_HOST),
      sourceUpdatedAt: null
    })
  }
  return courses
}

export async function fetchOpenStaxBooks(): Promise<CatalogCourse[]> {
  return parseOpenStaxBooks(await (await fetchCatalog(OPENSTAX_BOOKS_URL)).json())
}
