import {
  FREE_PROGRAMMING_BOOKS_PROVIDER,
  FREE_PROGRAMMING_BOOKS_SKIPPED_SECTIONS,
  FREE_PROGRAMMING_BOOKS_URL
} from './constants'
import { fetchCatalog } from './http'
import { cleanCourseUrl } from './text'
import type { CatalogCourse } from './types'

// "* [Title](https://link) - Author (notes)". Indented entries (sub-items) are read the same way.
const ENTRY = /^\s*[*-]\s+\[(.+?)\]\((\S+?)\)\s*(?:[-–]\s*(.*))?$/
const HEADING = /^(#{2,4})\s+(.+?)\s*$/

// The list is grouped under headings ("### Android", "#### SQL"); the topic headings an entry sits
// under go into its description, which is what lets "SQL" match a course just titled "CS 186".
export function parseFreeProgrammingBooks(markdown: string): CatalogCourse[] {
  const courses: CatalogCourse[] = []
  const seen = new Set<string>()
  const topics: string[] = []
  for (const line of markdown.split('\n')) {
    const heading = HEADING.exec(line)
    if (heading) {
      const level = heading[1].length
      topics.length = Math.max(0, level - 3)
      topics.push(heading[2])
      continue
    }
    const entry = ENTRY.exec(line)
    if (!entry || topics.length === 0) continue
    if (topics.some((topic) => FREE_PROGRAMMING_BOOKS_SKIPPED_SECTIONS.includes(topic))) continue
    const url = cleanCourseUrl(entry[2])
    if (!url || seen.has(url)) continue
    seen.add(url)
    const notes = entry[3]?.trim()
    courses.push({
      provider: FREE_PROGRAMMING_BOOKS_PROVIDER,
      // The link is the only stable identifier the list has.
      externalId: url,
      title: entry[1].trim(),
      description: [topics.join(' / '), notes].filter(Boolean).join('. ') || null,
      url,
      thumbnail: null,
      sourceUpdatedAt: null
    })
  }
  return courses
}

export async function fetchFreeProgrammingBooksCourses(): Promise<CatalogCourse[]> {
  return parseFreeProgrammingBooks(await (await fetchCatalog(FREE_PROGRAMMING_BOOKS_URL, 'text/plain')).text())
}
