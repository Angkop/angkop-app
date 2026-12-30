import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { afterEach, mock, test } from 'node:test'
import { UnsecuredJWT, decodeJwt } from 'jose'
import { createMlAuth } from './ml-auth'

const AUDIENCE = 'https://ml.example.run.app'
const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const CREDENTIALS = Buffer.from(
  JSON.stringify({
    client_email: 'caller@example.iam.gserviceaccount.com',
    private_key: privateKey.export({ type: 'pkcs8', format: 'pem' })
  })
).toString('base64')

function mockGoogle(expiresIn: string) {
  const idToken = new UnsecuredJWT({}).setExpirationTime(expiresIn).encode()
  return mock.method(globalThis, 'fetch', async () => Response.json({ id_token: idToken }))
}

afterEach(() => mock.restoreAll())

test('without credentials no header is sent and Google is not called', async () => {
  const fetchMock = mockGoogle('1h')
  assert.deepEqual(await createMlAuth(undefined, AUDIENCE)(), {})
  assert.deepEqual(await createMlAuth('', AUDIENCE)(), {})
  assert.equal(fetchMock.mock.callCount(), 0)
})

test('one token for the right service is shared until it is close to expiring', async () => {
  const fetchMock = mockGoogle('1h')
  const getHeaders = createMlAuth(CREDENTIALS, AUDIENCE)
  const [first, second] = await Promise.all([getHeaders(), getHeaders()])
  assert.match(first.Authorization, /^Bearer /)
  assert.deepEqual(first, second)
  await getHeaders()
  assert.equal(fetchMock.mock.callCount(), 1)

  const [, init] = fetchMock.mock.calls[0].arguments as unknown as [string, { body: URLSearchParams }]
  assert.equal(decodeJwt(init.body.get('assertion') ?? '').target_audience, AUDIENCE)
})

test('a token about to expire is replaced, and a failed sign-in is retried', async () => {
  const fetchMock = mockGoogle('1m')
  const getHeaders = createMlAuth(CREDENTIALS, AUDIENCE)
  await getHeaders()
  await getHeaders()
  assert.equal(fetchMock.mock.callCount(), 2)

  mock.restoreAll()
  mock.method(globalThis, 'fetch', async () => new Response('', { status: 400 }))
  const failing = createMlAuth(CREDENTIALS, AUDIENCE)
  await assert.rejects(failing(), /status 400/)
  mock.restoreAll()
  mockGoogle('1h')
  assert.match((await failing()).Authorization, /^Bearer /)
})

test('a malformed key is rejected without repeating it', () => {
  assert.throws(() => createMlAuth('not-a-key', AUDIENCE), (error: Error) => !error.message.includes('not-a-key'))
})
