import { isRecord, stringOrNull } from '../ingest/sources/json'
import { OPEN_TEXTBOOK_LIBRARY_PROVIDER, OPEN_TEXTBOOK_LIBRARY_URL } from './constants'
import { fetchCatalog } from './http'
import { cleanCourseUrl, toPlainDescription } from './text'
import type { CatalogCourse } from './types'

// One page (10 books) of the Open Textbook Library. English books only; their subjects
// ("Business, Accounting") lead the description so they weigh in the match.
export function parseOpenTextbookLibraryPage(body: unknown): { courses: CatalogCourse[]; totalPages: number } {
  if (!isRecord(body) || !Array.isArray(body.data)) {
    throw new Error('Open Textbook Library answered with an unexpected shape')
  }
  const courses: CatalogCourse[] = []
  for (const item of body.data) {
    if (!isRecord(item) || item.language !== 'eng') continue
    const title = stringOrNull(item.title)
    const rawUrl = stringOrNull(item.url)
    const url = rawUrl ? cleanCourseUrl(rawUrl) : null
    const id = typeof item.id === 'number' ? String(item.id) : null
    if (!title || !url || !id) continue
    const subjects = Array.isArray(item.subjects)
      ? item.subjects.map((subject) => (isRecord(subject) ? stringOrNull(subject.name) : null))
      : []
    const subjectText = subjects.filter((subject): subject is string => subject !== null).join(', ')
    const description = toPlainDescription(stringOrNull(item.description))
    courses.push({
      provider: OPEN_TEXTBOOK_LIBRARY_PROVIDER,
      externalId: id,
      title: `${title} (free textbook)`,
      description: [subjectText, description].filter(Boolean).join('. ') || null,
      url,
      thumbnail: null,
      sourceUpdatedAt: stringOrNull(item.updated_at)
    })
  }
  // Without the page count a pass can't tell it is finished, and guessing would end it early and
  // remove every book on the pages not read yet.
  const totalPages = isRecord(body.links) ? body.links.total_pages : undefined
  if (typeof totalPages !== 'number' || totalPages < 1) {
    throw new Error('Open Textbook Library answered without a page count')
  }
  return { courses, totalPages }
}

export async function fetchOpenTextbookLibraryPage(page: number): Promise<{ courses: CatalogCourse[]; totalPages: number }> {
  return parseOpenTextbookLibraryPage(await (await fetchCatalog(`${OPEN_TEXTBOOK_LIBRARY_URL}?page=${page}`)).json())
}
