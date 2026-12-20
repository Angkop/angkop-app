import assert from 'node:assert/strict'
import { test } from 'node:test'
import { vectorNorm } from './cosine'
import type { JobEmbedding } from './job-embeddings'
import { rankBehaviorJobs, resolveStrongestSignals, selectSignalJobs } from './behavior-ranking'

function embedding(values: number[]): JobEmbedding {
  const vector = Float64Array.from(values)
  return { vector, norm: vectorNorm(vector) }
}

test('a saved job past pending counts as applied and a pending one as saved', () => {
  const signals = resolveStrongestSignals({
    interactions: [],
    savedJobs: [
      { jobId: 'applied', status: 'AWAITING_INTERVIEW' },
      { jobId: 'saved', status: 'PENDING' }
    ]
  })
  assert.equal(signals.get('applied'), 'apply')
  assert.equal(signals.get('saved'), 'save')
})

test('the strongest interaction wins and dismissals are ignored', () => {
  const signals = resolveStrongestSignals({
    interactions: [
      { jobId: 'job', eventType: 'view' },
      { jobId: 'job', eventType: 'apply' },
      { jobId: 'job', eventType: 'view' },
      { jobId: 'dismissed', eventType: 'dismiss' }
    ],
    savedJobs: []
  })
  assert.equal(signals.get('job'), 'apply')
  assert.equal(signals.has('dismissed'), false)
})

test('a save event for a job that was unsaved only counts as a view', () => {
  const signals = resolveStrongestSignals({
    interactions: [{ jobId: 'unsaved', eventType: 'save' }],
    savedJobs: []
  })
  assert.equal(signals.get('unsaved'), 'view')
})

test('signal jobs keep the strongest first and respect the limit', () => {
  const selected = selectSignalJobs(
    new Map([
      ['viewed', 'view'],
      ['applied', 'apply'],
      ['saved', 'save']
    ]),
    2
  )
  assert.deepEqual(Array.from(selected.keys()), ['applied', 'saved'])
})

test('the reason comes from the interaction with the most weighted similarity', () => {
  const ranked = rankBehaviorJobs({
    candidates: [{ id: 'candidate', hybridScore: 0.6 }],
    signalJobs: new Map([
      ['viewed', 'view'],
      ['saved', 'save']
    ]),
    embeddings: new Map([
      ['candidate', embedding([1, 0])],
      ['viewed', embedding([1, 0])],
      ['saved', embedding([1, 1])]
    ]),
    limit: 5
  })
  assert.equal(ranked[0].signal, 'save')
})

test('ranking keeps the top jobs by the blended score, best first', () => {
  const ranked = rankBehaviorJobs({
    candidates: [
      { id: 'unrelated', hybridScore: 0.9 },
      { id: 'close', hybridScore: 0.5 },
      { id: 'weaker', hybridScore: 0.4 },
      { id: 'closest', hybridScore: 0.7 }
    ],
    signalJobs: new Map([['applied', 'apply']]),
    embeddings: new Map([
      ['applied', embedding([1, 0])],
      ['unrelated', embedding([0, 1])],
      ['close', embedding([1, 0.2])],
      ['weaker', embedding([1, 0.5])],
      ['closest', embedding([1, 0])]
    ]),
    limit: 2
  })
  assert.deepEqual(ranked.map((job) => job.jobId), ['closest', 'close'])
  assert.equal(ranked[0].hybridScore, 0.7)
})

test('a job is not explained by its own interaction', () => {
  const ranked = rankBehaviorJobs({
    candidates: [{ id: 'viewed', hybridScore: 0.8 }],
    signalJobs: new Map([['viewed', 'view']]),
    embeddings: new Map([['viewed', embedding([1, 0])]]),
    limit: 5
  })
  assert.equal(ranked.length, 0)
})

test('no signals means no results', () => {
  const ranked = rankBehaviorJobs({
    candidates: [{ id: 'job', hybridScore: 0.9 }],
    signalJobs: new Map(),
    embeddings: new Map([['job', embedding([1, 0])]]),
    limit: 5
  })
  assert.deepEqual(ranked, [])
})
