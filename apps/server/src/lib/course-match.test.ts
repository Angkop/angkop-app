import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EMBEDDING_DIMENSIONS, type Course } from '@angkop/shared'
import { createCourseMatcher, mergeCourses } from './course-match'

// A unit vector along one axis, blended toward a second axis by `mix` (0 = pure first axis).
function vector(axis: number, mix = 0, other = axis + 1): number[] {
  const values = new Array<number>(EMBEDDING_DIMENSIONS).fill(0)
  values[axis] = 1 - mix
  values[other] = mix
  return values
}

function row(title: string, embedding: number[]) {
  return {
    title,
    provider: 'Microsoft Learn',
    url: `https://learn.example/${title}`,
    thumbnail: null,
    description: null,
    embedding
  }
}

function course(url: string): Course {
  return { title: url, provider: 'Test', url }
}

function makeMatcher(rows: ReturnType<typeof row>[], vectors: Record<string, number[]>) {
  const calls = { loads: 0, embeds: [] as string[] }
  const match = createCourseMatcher({
    loadCourses: async () => {
      calls.loads++
      return rows
    },
    embedText: async ({ text }) => {
      calls.embeds.push(text)
      const embedding = vectors[text]
      if (!embedding) throw new Error('ML service down')
      return { embedding }
    },
    ttlMs: 1_000,
    threshold: 0.5,
    limit: 2,
    now: () => 0
  })
  return { match, calls }
}

test('each skill gets its closest courses, best first, above the threshold only', async () => {
  const { match } = makeMatcher(
    [row('close', vector(0, 0.1)), row('closest', vector(0)), row('far', vector(5)), row('nearish', vector(0, 0.3))],
    { React: vector(0) }
  )
  const result = await match(['React'])
  assert.deepEqual(
    result.get('React')?.map((entry) => entry.title),
    ['closest', 'close']
  )
})

test('a skill that fails to embed gets no courses instead of failing the report', async () => {
  const { match } = makeMatcher([row('a', vector(0))], { React: vector(0) })
  const result = await match(['React', 'Unknown'])
  assert.equal(result.get('React')?.length, 1)
  assert.deepEqual(result.get('Unknown'), [])
})

test('the catalog is loaded once and reused', async () => {
  const { match, calls } = makeMatcher([row('a', vector(0))], { React: vector(0) })
  await match(['React'])
  await match(['React'])
  assert.equal(calls.loads, 1)
})

test('courses without a usable embedding are left out', async () => {
  const { match } = makeMatcher([row('empty', []), row('ok', vector(0))], { React: vector(0) })
  assert.deepEqual(
    (await match(['React'])).get('React')?.map((entry) => entry.title),
    ['ok']
  )
})

test('mergeCourses puts ingested courses first, drops repeated links and caps the list', () => {
  const merged = mergeCourses([course('a'), course('b')], [course('b'), course('c'), course('d')], 3)
  assert.deepEqual(
    merged.map((entry) => entry.url),
    ['a', 'b', 'c']
  )
})

test('mergeCourses keeps the fallback when nothing was matched', () => {
  assert.deepEqual(
    mergeCourses([], [course('youtube')]).map((entry) => entry.url),
    ['youtube']
  )
})
