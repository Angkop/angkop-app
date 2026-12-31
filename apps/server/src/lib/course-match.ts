import type { Course, EmbedRequest, EmbedResponse } from '@angkop/shared'
import { youtubeThumbnail } from './course-thumbnail'
import { loadEmbeddingBatches } from './embedding-batches'
import { rankBySimilarity, toEmbeddedItems, type EmbeddedItem } from './embedding-match'
import { embed } from './ml-client'
import { prisma } from './prisma'
import { createTtlCache } from './ttl-cache'

// How close a course (title + description) must be to a skill name to be recommended for it.
// A starting point, to be tuned: below it, the ML service's own suggestions are used instead.
export const COURSE_MATCH_THRESHOLD = 0.45

// Courses shown per skill gap.
export const COURSES_PER_GAP = 3

// The catalog only changes with the nightly course ingest.
const COURSE_EMBEDDINGS_TTL_MS = 60 * 60 * 1000

type CourseRow = {
  title: string
  provider: string
  url: string
  thumbnail: string | null
  description: string | null
  embedding: ArrayLike<number>
}

// free-programming-books only lists links to courses hosted elsewhere, so its courses are shown
// under the site that hosts them ("youtube.com", "ocw.mit.edu") rather than the list's name.
const HOST_LABELED_PROVIDERS = new Set(['free-programming-books'])

export function displayProvider(provider: string, url: string): string {
  if (!HOST_LABELED_PROVIDERS.has(provider)) return provider
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return provider
  }
}

// Ingested courses first, then the fallback ones (the ML service's curated list, YouTube or
// search link), without repeating a link, up to `limit`.
export function mergeCourses(primary: Course[], fallback: Course[], limit = COURSES_PER_GAP): Course[] {
  const merged: Course[] = []
  const seen = new Set<string>()
  for (const course of [...primary, ...fallback]) {
    if (merged.length >= limit) break
    if (seen.has(course.url)) continue
    seen.add(course.url)
    merged.push(course)
  }
  return merged
}

export function createCourseMatcher({
  loadCourses,
  embedText,
  ttlMs,
  threshold = COURSE_MATCH_THRESHOLD,
  limit = COURSES_PER_GAP,
  now = Date.now
}: {
  loadCourses: () => Promise<CourseRow[]>
  embedText: (request: EmbedRequest) => Promise<EmbedResponse>
  ttlMs: number
  threshold?: number
  limit?: number
  now?: () => number
}) {
  const getCourses = createTtlCache<EmbeddedItem<Course>[]>(
    async () =>
      toEmbeddedItems(
        (await loadCourses()).map((row) => ({
          embedding: row.embedding,
          item: {
            title: row.title,
            provider: displayProvider(row.provider, row.url),
            url: row.url,
            thumbnail: row.thumbnail ?? youtubeThumbnail(row.url),
            description: row.description
          }
        }))
      ),
    ttlMs,
    now
  )

  // The closest ingested courses for each skill (by name). A skill that fails to embed, or that
  // nothing is close enough to, gets an empty list, so the caller falls back to its own courses.
  return async function matchCoursesForSkills(skills: string[]): Promise<Map<string, Course[]>> {
    const matches = new Map<string, Course[]>()
    if (skills.length === 0) return matches
    const courses = await getCourses()
    if (courses.length === 0) return matches

    await Promise.all(
      skills.map(async (skill) => {
        try {
          const { embedding } = await embedText({ text: skill })
          matches.set(
            skill,
            rankBySimilarity(embedding, courses, { threshold, limit }).map((ranked) => ranked.item)
          )
        } catch {
          matches.set(skill, [])
        }
      })
    )
    return matches
  }
}

export const matchCoursesForSkills = createCourseMatcher({
  loadCourses: () =>
    loadEmbeddingBatches((afterId: number | null, size) =>
      prisma.course.findMany({
        where: { deleted: false, ...(afterId === null ? {} : { id: { gt: afterId } }) },
        select: { id: true, title: true, provider: true, url: true, thumbnail: true, description: true, embedding: true },
        orderBy: { id: 'asc' },
        take: size
      })
    ),
  embedText: embed,
  ttlMs: COURSE_EMBEDDINGS_TTL_MS
})
