// Prisma holds a query's whole result in memory several times over while it reads it. For thousands
// of rows with 384 numbers each that is hundreds of MB, more than the 512 MB the API is hosted with,
// so they are read this many at a time.
export const EMBEDDING_BATCH_SIZE = 250

type Row<TId> = { id: TId; embedding: number[] }

// Reads every row in id order, a batch at a time, and packs each embedding into a typed array as it
// arrives. `loadBatch` returns up to `size` rows with an id above `afterId` (null for the first).
export async function loadEmbeddingBatches<TId, TRow extends Row<TId>>(
  loadBatch: (afterId: TId | null, size: number) => Promise<(TRow & Row<TId>)[]>,
  size = EMBEDDING_BATCH_SIZE
): Promise<(Omit<TRow, 'embedding'> & { embedding: Float64Array })[]> {
  const all: (Omit<TRow, 'embedding'> & { embedding: Float64Array })[] = []
  let afterId: TId | null = null
  for (;;) {
    const batch: (TRow & Row<TId>)[] = await loadBatch(afterId, size)
    for (const row of batch) all.push({ ...row, embedding: Float64Array.from(row.embedding) })
    if (batch.length < size) return all
    afterId = batch[batch.length - 1].id
  }
}
