import { catalogThumbnail } from '../../lib/course-thumbnail'
import { isRecord, stringOrNull } from '../ingest/sources/json'
import { MICROSOFT_LEARN_CATALOG_URL, MICROSOFT_LEARN_IMAGE_HOST, MICROSOFT_LEARN_PROVIDER } from './constants'
import { fetchCatalog } from './http'
import { cleanCourseUrl, toPlainDescription } from './text'
import type { CatalogCourse } from './types'

// Learning paths, instructor-led courses and the short modules they are built from. Each
// comes with its own badge artwork.
export function parseMicrosoftLearnCatalog(body: unknown): CatalogCourse[] {
  if (!isRecord(body)) throw new Error('Microsoft Learn answered with an unexpected shape')
  const items = [body.learningPaths, body.courses, body.modules].flatMap((list) => (Array.isArray(list) ? list : []))
  const courses: CatalogCourse[] = []
  for (const item of items) {
    if (!isRecord(item)) continue
    const externalId = stringOrNull(item.uid)
    const title = stringOrNull(item.title)
    const rawUrl = stringOrNull(item.url)
    const url = rawUrl ? cleanCourseUrl(rawUrl) : null
    // A course without a link is no use to someone who wants to open it, so it is skipped.
    if (!externalId || !title || !url) continue
    courses.push({
      provider: MICROSOFT_LEARN_PROVIDER,
      externalId,
      title,
      description: toPlainDescription(stringOrNull(item.summary)),
      url,
      thumbnail: catalogThumbnail(stringOrNull(item.icon_url), MICROSOFT_LEARN_IMAGE_HOST),
      sourceUpdatedAt: stringOrNull(item.last_modified)
    })
  }
  return courses
}

export async function fetchMicrosoftLearnCourses(): Promise<CatalogCourse[]> {
  return parseMicrosoftLearnCatalog(await (await fetchCatalog(MICROSOFT_LEARN_CATALOG_URL)).json())
}
