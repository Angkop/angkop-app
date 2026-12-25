// Sends an approved application email through the user's own Gmail account.
//
// The browser asks Google for a short-lived token with the gmail.send scope only when the user
// presses Approve and Send (incremental consent, separate from sign-in), and passes it with that
// one request. The token is checked here, used once and never stored or logged, so the server
// holds no long-lived Gmail access for anyone.

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID ?? ''
const GMAIL_SEND_SCOPE = 'https://www.googleapis.com/auth/gmail.send'
const TOKENINFO_URL = 'https://oauth2.googleapis.com/tokeninfo'
const GMAIL_SEND_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send'
const GOOGLE_REQUEST_TIMEOUT_MS = 15_000

// Readable by the user: the resolver passes the message straight to the toast.
export class GmailSendError extends Error {}

type TokenInfo = {
  aud?: string
  scope?: string
  email?: string
  email_verified?: string
}

function isTokenInfo(value: unknown): value is TokenInfo {
  return typeof value === 'object' && value !== null
}

// Fails unless the token was issued to Angkop's own Google client, carries gmail.send, and
// belongs to the signed-in user's own Google account: a token for another app or another
// mailbox is refused before anything is sent.
export async function verifyGmailAccessToken(accessToken: string, expectedEmail: string): Promise<void> {
  if (!GOOGLE_CLIENT_ID) {
    throw new GmailSendError('Sending through Gmail is not set up on this server yet.')
  }

  // POSTed, not in the query string, so the token never lands in a URL that could be logged.
  const response = await fetch(TOKENINFO_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ access_token: accessToken }).toString(),
    signal: AbortSignal.timeout(GOOGLE_REQUEST_TIMEOUT_MS)
  })
  if (!response.ok) {
    throw new GmailSendError('Gmail access has expired. Approve and send again to reconnect.')
  }
  const info: unknown = await response.json()
  if (!isTokenInfo(info)) {
    throw new GmailSendError('Could not confirm your Gmail access. Try again.')
  }
  if (info.aud !== GOOGLE_CLIENT_ID) {
    throw new GmailSendError('This Gmail access was not granted to Angkop.')
  }
  const scopes = new Set((info.scope ?? '').split(' '))
  if (!scopes.has(GMAIL_SEND_SCOPE)) {
    throw new GmailSendError('Allow Angkop to send email on your behalf to send this application.')
  }
  if (!info.email || info.email.toLowerCase() !== expectedEmail.toLowerCase()) {
    throw new GmailSendError(`Choose the Google account you signed in with (${expectedEmail}).`)
  }
}

// Header values are single lines: a line break here would let a value add its own headers.
function headerSafe(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim()
}

// RFC 2047 encoded-word, so a subject with ñ or an en dash survives every mail client.
function encodeHeaderWord(value: string): string {
  return `=?UTF-8?B?${Buffer.from(value, 'utf8').toString('base64')}?=`
}

function wrapBase64(value: string): string {
  return value.replace(/.{1,76}/g, (line) => `${line}\r\n`)
}

export function buildRawMessage(input: { to: string; subject: string; body: string }): string {
  const message = [
    `To: ${headerSafe(input.to)}`,
    `Subject: ${encodeHeaderWord(headerSafe(input.subject))}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase64(Buffer.from(input.body.replace(/\r?\n/g, '\r\n'), 'utf8').toString('base64'))
  ].join('\r\n')
  return Buffer.from(message, 'utf8').toString('base64url')
}

type GmailSendResponse = { id?: string }

// Gmail fills in From with the account the token belongs to, which verifyGmailAccessToken has
// already matched to the signed-in user. Returns Gmail's message id.
export async function sendGmailMessage(
  accessToken: string,
  input: { to: string; subject: string; body: string }
): Promise<string> {
  const response = await fetch(GMAIL_SEND_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw: buildRawMessage(input) }),
    signal: AbortSignal.timeout(GOOGLE_REQUEST_TIMEOUT_MS)
  })
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new GmailSendError('Gmail did not accept the request. Approve and send again to reconnect.')
    }
    throw new GmailSendError(`Gmail could not send the email (status ${response.status}). Try again.`)
  }
  const result = (await response.json()) as GmailSendResponse
  return result.id ?? ''
}
