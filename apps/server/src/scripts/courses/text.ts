import * as cheerio from 'cheerio'
import { MAX_COURSE_DESCRIPTION_LENGTH } from './constants'

// Catalog descriptions are often HTML fragments ("<p>Learn how ...</p>"); only their text is kept,
// trimmed to a length that is plenty for matching.
export function toPlainDescription(value: string | null): string | null {
  if (!value) return null
  const text = cheerio.load(value).text().replace(/\s+/g, ' ').trim()
  return text ? text.slice(0, MAX_COURSE_DESCRIPTION_LENGTH) : null
}

// An https link with tracking parameters removed, or null for anything that isn't https.
export function cleanCourseUrl(raw: string): string | null {
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:') return null
    url.searchParams.delete('WT.mc_id')
    for (const key of [...url.searchParams.keys()]) {
      if (key.startsWith('utm_')) url.searchParams.delete(key)
    }
    return url.toString()
  } catch {
    return null
  }
}
