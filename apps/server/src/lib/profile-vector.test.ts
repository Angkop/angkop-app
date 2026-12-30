import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EMBEDDING_DIMENSIONS, MATCH_SCORE_THRESHOLDS, blendHybridScore } from '@angkop/shared'
import { semanticScore, vectorNorm } from './cosine'
import { profileVector } from './profile-vector'

const EMBEDDING: number[] = new Array(EMBEDDING_DIMENSIONS).fill(0.05)

function scoreAgainstIdenticalJob(profile: Parameters<typeof profileVector>[0]): number {
  const user = profileVector(profile)
  return semanticScore(user, vectorNorm(user), EMBEDDING, vectorNorm(EMBEDDING))
}

test('a blank profile scores 0 even though an embedding is stored for it', () => {
  assert.equal(scoreAgainstIdenticalJob({ skillsText: '', embedding: EMBEDDING }), 0)
  assert.equal(scoreAgainstIdenticalJob({ skillsText: '  ', embedding: EMBEDDING }), 0)
})

test('a missing profile or embedding scores 0', () => {
  assert.equal(scoreAgainstIdenticalJob(null), 0)
  assert.equal(scoreAgainstIdenticalJob({ skillsText: 'Skills: React', embedding: [] }), 0)
})

test('a filled-in profile keeps its embedding', () => {
  assert.deepEqual(Array.from(profileVector({ skillsText: 'Skills: React', embedding: EMBEDDING })), EMBEDDING)
})

test('a perfect preference fit cannot list a job for a blank profile', () => {
  const semantic = scoreAgainstIdenticalJob({ skillsText: '', embedding: EMBEDDING })
  assert.ok(blendHybridScore(semantic, null, 0, 1).hybridScore < MATCH_SCORE_THRESHOLDS.MINIMUM)
})
