import { EMBEDDING_DIMENSIONS } from '@angkop/shared'
import { cosineSimilarity, vectorNorm } from './cosine'

export type EmbeddedItem<T> = {
  item: T
  vector: Float64Array
  norm: number
}

export type RankedItem<T> = {
  item: T
  similarity: number
}

// Turns stored rows into vectors measured once. Rows whose embedding is missing or the wrong
// length (not embedded yet) are left out rather than failing every comparison.
export function toEmbeddedItems<T>(rows: { embedding: ArrayLike<number>; item: T }[]): EmbeddedItem<T>[] {
  const items: EmbeddedItem<T>[] = []
  for (const row of rows) {
    if (row.embedding.length !== EMBEDDING_DIMENSIONS) continue
    const vector = Float64Array.from(row.embedding)
    items.push({ item: row.item, vector, norm: vectorNorm(vector) })
  }
  return items
}

// The `limit` items most similar to `query` (cosine, same arithmetic as the ML service), keeping
// only those at or above `threshold`, best first.
export function rankBySimilarity<T>(
  query: ArrayLike<number>,
  items: EmbeddedItem<T>[],
  { threshold, limit }: { threshold: number; limit: number }
): RankedItem<T>[] {
  if (query.length !== EMBEDDING_DIMENSIONS || limit <= 0) return []
  const queryNorm = vectorNorm(query)
  const ranked: RankedItem<T>[] = []
  for (const candidate of items) {
    const similarity = cosineSimilarity(query, queryNorm, candidate.vector, candidate.norm)
    if (similarity >= threshold) ranked.push({ item: candidate.item, similarity })
  }
  ranked.sort((a, b) => b.similarity - a.similarity)
  return ranked.slice(0, limit)
}
