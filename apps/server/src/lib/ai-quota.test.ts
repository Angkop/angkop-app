import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AiLimitError, createAiQuota, nextResetAt, parseEmailList } from './ai-quota'

function setup(unlimitedUserId?: string) {
  const counts = new Map<string, number>()
  const clock = { now: Date.parse('2026-12-31T09:00:00Z') }
  const quota = createAiQuota({
    limit: 3,
    isUnlimited: async (userId) => userId === unlimitedUserId,
    increment: async (key) => {
      const next = (counts.get(key) ?? 0) + 1
      counts.set(key, next)
      return next
    },
    decrement: async (key) => {
      counts.set(key, (counts.get(key) ?? 0) - 1)
    },
    read: async (key) => counts.get(key) ?? 0,
    now: () => clock.now
  })
  return { ...quota, clock }
}

test('the fourth use in a day is refused without making the request', async () => {
  const { withAiUse } = setup()
  let requests = 0
  const request = async () => ++requests
  for (let use = 0; use < 3; use++) await withAiUse('a', request)

  await assert.rejects(withAiUse('a', request), AiLimitError)
  assert.equal(requests, 3)
  assert.equal(await withAiUse('b', request), 4)
})

test('simultaneous requests cannot pass the limit', async () => {
  const { withAiUse } = setup()
  const results = await Promise.allSettled(Array.from({ length: 5 }, () => withAiUse('a', async () => 'ok')))
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 3)
})

test('a failed request gives the use back', async () => {
  const { withAiUse } = setup()
  for (let attempt = 0; attempt < 4; attempt++) {
    await assert.rejects(
      withAiUse('a', async () => {
        throw new Error('Gemini is down')
      }),
      /Gemini is down/
    )
  }
  for (let use = 0; use < 3; use++) assert.equal(await withAiUse('a', async () => 'ok'), 'ok')
})

test('an unlimited user is never refused', async () => {
  const { withAiUse } = setup('owner')
  for (let use = 0; use < 10; use++) assert.equal(await withAiUse('owner', async () => 'ok'), 'ok')
})

test('the allowance comes back at the next Pacific midnight', async () => {
  const { withAiUse, clock } = setup()
  for (let use = 0; use < 3; use++) await withAiUse('a', async () => 'ok')
  clock.now = nextResetAt(clock.now).getTime() - 1
  await assert.rejects(withAiUse('a', async () => 'ok'), /Jan 1, 4:00\sPM Philippine time/)
  clock.now += 1
  assert.equal(await withAiUse('a', async () => 'ok'), 'ok')
})

test('the usage counts down and is null for an unlimited user', async () => {
  const { withAiUse, getAiUsage } = setup('owner')
  const resetsAt = '2027-01-01T08:00:00.000Z'
  assert.deepEqual(await getAiUsage('a'), { limit: 3, remaining: 3, resetsAt })
  await withAiUse('a', async () => 'ok')
  assert.deepEqual(await getAiUsage('a'), { limit: 3, remaining: 2, resetsAt })
  assert.equal(await getAiUsage('owner'), null)
})

test('the reset time follows daylight saving', () => {
  assert.equal(nextResetAt(Date.parse('2026-12-31T09:00:00Z')).toISOString(), '2027-01-01T08:00:00.000Z')
  assert.equal(nextResetAt(Date.parse('2026-07-01T09:00:00Z')).toISOString(), '2026-07-02T07:00:00.000Z')
})

test('the email list ignores case, spaces and empty entries', () => {
  assert.deepEqual([...parseEmailList(' Owner@Example.com, ,b@example.com')], ['owner@example.com', 'b@example.com'])
  assert.equal(parseEmailList(undefined).size, 0)
})
