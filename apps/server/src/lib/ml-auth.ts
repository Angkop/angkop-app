import { SignJWT, decodeJwt, importPKCS8 } from 'jose'

// Signs in to the ML service on Google Cloud Run, which is private: Google turns away any request
// without an ID token from an account allowed to call it.
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token'
const TOKEN_REQUEST_TIMEOUT_MS = 10_000
// Google's tokens last an hour. A new one is fetched this long before that, so a token never lapses
// during a slow Gemini request.
const REFRESH_MARGIN_MS = 5 * 60_000

type ServiceAccountKey = { clientEmail: string; privateKey: string }

// ML_SERVICE_CREDENTIALS is the service account's JSON key file, base64-encoded so it fits on one
// line. Errors never include the value.
export function parseCredentials(encoded: string): ServiceAccountKey {
  let key: { client_email?: unknown; private_key?: unknown }
  try {
    key = JSON.parse(Buffer.from(encoded, 'base64').toString('utf8'))
  } catch {
    throw new Error('ML_SERVICE_CREDENTIALS is not a base64-encoded JSON key')
  }
  if (typeof key.client_email !== 'string' || typeof key.private_key !== 'string') {
    throw new Error('ML_SERVICE_CREDENTIALS has no client_email or private_key')
  }
  return { clientEmail: key.client_email, privateKey: key.private_key }
}

async function requestIdToken(credentials: ServiceAccountKey, audience: string): Promise<string> {
  const assertion = await new SignJWT({ target_audience: audience })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuer(credentials.clientEmail)
    .setAudience(GOOGLE_TOKEN_URL)
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(await importPKCS8(credentials.privateKey, 'RS256'))

  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
    signal: AbortSignal.timeout(TOKEN_REQUEST_TIMEOUT_MS)
  })
  if (!response.ok) throw new Error(`Google refused the ML service sign-in with status ${response.status}`)
  const { id_token: idToken } = (await response.json()) as { id_token?: string }
  if (!idToken) throw new Error('Google sent no ID token for the ML service')
  return idToken
}

// Returns a function giving the headers each ML request needs. Without credentials (local
// development, the nightly ingest's own copy of the service) that is none.
export function createMlAuth(encodedCredentials: string | undefined, audience: string) {
  if (!encodedCredentials) return async (): Promise<Record<string, string>> => ({})

  const credentials = parseCredentials(encodedCredentials)
  let current: { token: Promise<string>; refreshAt: number } | null = null

  return async (): Promise<Record<string, string>> => {
    if (!current || Date.now() >= current.refreshAt) {
      // Requests that arrive while this one is in flight share it.
      const entry = { token: requestIdToken(credentials, audience), refreshAt: Infinity }
      current = entry
      entry.token.then(
        (token) => {
          entry.refreshAt = (decodeJwt(token).exp ?? 0) * 1000 - REFRESH_MARGIN_MS
        },
        () => {
          // A failed sign-in isn't kept, so the next request tries again.
          if (current === entry) current = null
        }
      )
    }
    return { Authorization: `Bearer ${await current.token}` }
  }
}
