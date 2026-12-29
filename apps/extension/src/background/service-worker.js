// Makes every Angkop API call, for Angkop's own listing pages and external job sites alike. The
// access token stays in here: content scripts only ever receive a job id and a score.
importScripts('/src/config.js')

const { apiUrl: ANGKOP_API_URL, webUrl: ANGKOP_WEB_ORIGIN, readAttempts: READ_ATTEMPTS } = globalThis.ANGKOP_CONFIG
// chrome.storage.session is kept in memory, cleared when the browser closes, and unreadable from
// content scripts.
const TOKEN_KEY = 'accessToken'
const FETCH_TIMEOUT_MS = globalThis.ANGKOP_CONFIG.requestTimeoutMs
// Scoring a job Angkop doesn't have means the server reads it from the job site's API first.
const LIVE_SCORE_TIMEOUT_MS = 25000
// Treat a token this close to expiry as stale, so it doesn't lapse mid-request.
const TOKEN_EXPIRY_MARGIN_MS = 10000

const SAVE_JOB_MUTATION = 'mutation SaveJob($jobId: ID!) { saveJob(jobId: $jobId) { id } }'
const LOG_INTERACTION_MUTATION =
  'mutation LogInteraction($jobId: ID!, $eventType: String!) { logInteraction(jobId: $jobId, eventType: $eventType) }'

class SignedOutError extends Error {}

function isFresh(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return payload.exp * 1000 > Date.now() + TOKEN_EXPIRY_MARGIN_MS
  } catch {
    return false
  }
}

async function storeSession(token) {
  if (typeof token === 'string' && token) await chrome.storage.session.set({ [TOKEN_KEY]: token })
  else await chrome.storage.session.remove(TOKEN_KEY)
}

async function apiFetch(path, options = {}, timeoutMs = FETCH_TIMEOUT_MS) {
  const { [TOKEN_KEY]: token } = await chrome.storage.session.get(TOKEN_KEY)
  if (!token || !isFresh(token)) throw new SignedOutError('No signed-in session')
  const response = await fetch(`${ANGKOP_API_URL}${path}`, {
    ...options,
    headers: { ...(options.headers ?? {}), Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(timeoutMs)
  })
  if (response.status === 401) throw new SignedOutError('Session rejected')
  return response
}

// Tries again only when the server didn't answer in time, which is what a sleeping one looks like.
// For reads only: repeating a write could log the same action twice.
async function apiRead(path, timeoutMs) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await apiFetch(path, {}, timeoutMs)
    } catch (error) {
      if (error.name !== 'TimeoutError' || attempt >= READ_ATTEMPTS) throw error
    }
  }
}

async function mutate(query, variables) {
  const response = await apiFetch('/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables })
  })
  const body = await response.json()
  if (!response.ok || body.errors) throw new Error('Angkop rejected the request')
}

// A job Angkop doesn't have: scored on the spot. It is stored only if the user saves it, so until
// then there is no job id to apply to, dismiss or log a view against.
async function loadLiveScore(query) {
  const response = await apiRead(`/api/external-jobs/score?${query}`, LIVE_SCORE_TIMEOUT_MS)
  if (response.status === 404) return { status: 'unknown-job' }
  if (response.status === 429) return { status: 'limit-reached' }
  if (!response.ok) throw new Error(`Live score failed with ${response.status}`)
  const { hybridScore } = await response.json()
  return { status: 'scored-live', hybridScore }
}

// Query strings can carry referral codes and tracking ids, so only the page's path is sent.
function withoutQuery(pageUrl) {
  const { origin, pathname } = new URL(pageUrl)
  return origin + pathname
}

async function saveExternalJob(pageUrl) {
  const response = await apiFetch(
    '/api/external-jobs',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: withoutQuery(pageUrl) })
    },
    LIVE_SCORE_TIMEOUT_MS
  )
  if (!response.ok) throw new Error(`Saving the job failed with ${response.status}`)
  const { jobId } = await response.json()
  return recordAction(jobId, 'save')
}

async function loadJob(pageUrl) {
  const query = `url=${encodeURIComponent(withoutQuery(pageUrl))}`
  const lookup = await apiRead(`/api/external-jobs/lookup?${query}`)
  if (lookup.status === 404) return loadLiveScore(query)
  if (!lookup.ok) throw new Error(`Job lookup failed with ${lookup.status}`)
  const { jobId, saved } = await lookup.json()

  const [score] = await Promise.all([
    apiRead(`/api/match-score/${encodeURIComponent(jobId)}`),
    // A view that fails to log shouldn't cost the user their score.
    mutate(LOG_INTERACTION_MUTATION, { jobId, eventType: 'view' }).catch((error) =>
      console.warn('[Angkop] Could not log the view', error)
    )
  ])
  if (!score.ok) throw new Error(`Match score failed with ${score.status}`)
  const { hybridScore } = await score.json()
  return { status: 'scored', jobId, saved, hybridScore }
}

// A listing on Angkop itself. The page logs its own view.
async function loadListing(jobId) {
  const response = await apiRead(`/api/match-score/${encodeURIComponent(jobId)}`)
  if (response.status === 404) return { status: 'unknown-job' }
  if (!response.ok) throw new Error(`Match score failed with ${response.status}`)
  const { hybridScore, saved } = await response.json()
  return { status: 'scored', jobId, saved, hybridScore }
}

async function recordAction(jobId, action) {
  // saveJob also logs the 'save' interaction, and puts the job on the user's Applications page.
  if (action === 'save') await mutate(SAVE_JOB_MUTATION, { jobId })
  else if (action === 'apply' || action === 'dismiss') {
    await mutate(LOG_INTERACTION_MUTATION, { jobId, eventType: action })
  } else throw new Error(`Unknown action ${action}`)
  return { status: 'done' }
}

async function handleMessage(message, sender) {
  if (message.type === 'session') {
    // Only Angkop's own pages may set or clear the session.
    if (sender.origin !== ANGKOP_WEB_ORIGIN) throw new Error('Session sent from another site')
    await storeSession(message.token)
    return { status: 'done' }
  }
  if (message.type === 'load-listing') return loadListing(message.jobId)
  if (message.type === 'load-job') return loadJob(message.url)
  if (message.type === 'save-external') return saveExternalJob(message.url)
  if (message.type === 'job-action') return recordAction(message.jobId, message.action)
  throw new Error(`Unknown message ${message.type}`)
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender)
    .catch((error) => {
      if (error instanceof SignedOutError) return { status: 'signed-out' }
      console.error('[Angkop]', error)
      return { status: 'error' }
    })
    .then(sendResponse)
  // Keeps the channel open for the async response.
  return true
})
