import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadEmbeddingBatches } from './embedding-batches'

function makeLoader(count: number) {
  const rows = Array.from({ length: count }, (_, index) => ({ id: index + 1, title: `t${index + 1}`, embedding: [index] }))
  const cursors: (number | null)[] = []
  const load = async (afterId: number | null, size: number) => {
    cursors.push(afterId)
    return rows.filter((row) => row.id > (afterId ?? 0)).slice(0, size)
  }
  return { load, cursors }
}

test('every row is read once, in batches, with its embedding packed', async () => {
  const { load, cursors } = makeLoader(5)
  const rows = await loadEmbeddingBatches(load, 2)
  assert.deepEqual(rows.map((row) => row.id), [1, 2, 3, 4, 5])
  assert.deepEqual(cursors, [null, 2, 4])
  assert.ok(rows[4].embedding instanceof Float64Array)
  assert.equal(rows[4].embedding[0], 4)
  assert.equal(rows[4].title, 't5')
})

test('a last batch that is exactly full, and an empty table, both end the reading', async () => {
  assert.equal((await loadEmbeddingBatches(makeLoader(4).load, 2)).length, 4)
  assert.equal((await loadEmbeddingBatches(makeLoader(0).load, 2)).length, 0)
})
