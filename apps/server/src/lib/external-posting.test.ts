import assert from 'node:assert/strict'
import { afterEach, mock, test } from 'node:test'
import { fetchExternalListing } from './external-posting'

const DESCRIPTION = '<p>Build web features for our customers.</p>'

function mockFetch(status: number, body: unknown) {
  return mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify(body), { status }))
}

afterEach(() => mock.restoreAll())

test('a single-job site is asked for just that job', async () => {
  const fetchMock = mockFetch(200, { id: 'abc', text: 'Web Developer', hostedUrl: 'https://x', description: DESCRIPTION })
  const listing = await fetchExternalListing({ id: 'x', ats: 'lever', slug: '1840&Company', jobId: 'abc' })
  assert.equal(listing?.title, 'Web Developer')
  assert.equal(listing?.company, '1840 & Company')
  assert.equal(listing?.id, 'angkop-lever-1840-company_abc')
  assert.match(listing?.description ?? '', /Build web features/)
  assert.equal(fetchMock.mock.calls[0].arguments[0], 'https://api.lever.co/v0/postings/1840%26Company/abc?mode=json')
})

test('a board is read once for several of its jobs', async () => {
  const job = (id: string) => ({ id, title: `Role ${id}`, jobUrl: 'https://x', descriptionHtml: DESCRIPTION })
  const fetchMock = mockFetch(200, { jobs: [job('a'), job('b')] })
  const read = (jobId: string) => fetchExternalListing({ id: jobId, ats: 'ashby', slug: 'acme-labs', jobId })
  const first = await read('a')
  assert.equal(first?.title, 'Role a')
  assert.equal(first?.company, 'Acme Labs')
  assert.equal((await read('b'))?.title, 'Role b')
  assert.equal(await read('gone'), null)
  assert.equal(fetchMock.mock.callCount(), 1)
})

test('a missing posting is null, and a failed board read is retried', async () => {
  mockFetch(404, {})
  assert.equal(await fetchExternalListing({ id: 'x', ats: 'greenhouse', slug: 'acme', jobId: '1' }), null)
  mock.restoreAll()
  const fetchMock = mockFetch(500, {})
  const ref = { id: 'x', ats: 'workable', slug: 'acme', jobId: 'A1' } as const
  await assert.rejects(fetchExternalListing(ref))
  await assert.rejects(fetchExternalListing(ref))
  assert.equal(fetchMock.mock.callCount(), 2)
})
