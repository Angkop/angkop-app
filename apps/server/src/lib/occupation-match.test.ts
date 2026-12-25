import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EMBEDDING_DIMENSIONS } from '@angkop/shared'
import { createOccupationMatcher } from './occupation-match'

function vector(axis: number, mix = 0): number[] {
  const values = new Array<number>(EMBEDDING_DIMENSIONS).fill(0)
  values[axis] = 1 - mix
  values[axis + 1] = mix
  return values
}

const OCCUPATIONS = [
  { id: 1, title: 'user interface developer', essentialSkills: ['web programming'], embedding: vector(0) },
  { id: 2, title: 'nurse', essentialSkills: ['patient care'], embedding: vector(10) },
  { id: 3, title: 'not embedded yet', essentialSkills: [], embedding: [] }
]

test('a job gets the closest occupation', () => {
  const match = createOccupationMatcher(OCCUPATIONS, 0.5)
  assert.equal(match(vector(0, 0.2))?.title, 'user interface developer')
  assert.equal(match(vector(10))?.id, 2)
})

test('a job close to no occupation gets none', () => {
  const match = createOccupationMatcher(OCCUPATIONS, 0.5)
  assert.equal(match(vector(50)), null)
})

test('an embedding of the wrong length matches nothing', () => {
  const match = createOccupationMatcher(OCCUPATIONS, 0.5)
  assert.equal(match([1, 0, 0]), null)
})
