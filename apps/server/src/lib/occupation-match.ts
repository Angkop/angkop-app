import type { PrismaClient } from '@prisma/client'
import { rankBySimilarity, toEmbeddedItems } from './embedding-match'

// How close a job's embedding must be to an ESCO occupation's (title + description) to count as
// that occupation. A starting point, to be tuned against real listings: too low and a job picks
// up an unrelated occupation's skills, too high and most jobs get none.
export const OCCUPATION_MATCH_THRESHOLD = 0.45

export type MatchedOccupation = {
  id: number
  title: string
  essentialSkills: string[]
}

// Finds the ESCO occupation closest to a job's embedding, or null when none is close enough.
export function createOccupationMatcher(
  rows: { id: number; title: string; essentialSkills: string[]; embedding: number[] }[],
  threshold = OCCUPATION_MATCH_THRESHOLD
): (jobEmbedding: number[]) => MatchedOccupation | null {
  const items = toEmbeddedItems(
    rows.map((row) => ({
      embedding: row.embedding,
      item: { id: row.id, title: row.title, essentialSkills: row.essentialSkills }
    }))
  )
  return function match(jobEmbedding: number[]): MatchedOccupation | null {
    return rankBySimilarity(jobEmbedding, items, { threshold, limit: 1 })[0]?.item ?? null
  }
}

// Every live occupation, loaded once per ingest run (~3,000 rows once ESCO is fully synced).
export async function loadOccupationMatcher(
  prisma: PrismaClient
): Promise<(jobEmbedding: number[]) => MatchedOccupation | null> {
  const rows = await prisma.occupation.findMany({
    where: { deleted: false },
    select: { id: true, title: true, essentialSkills: true, embedding: true }
  })
  return createOccupationMatcher(rows)
}
