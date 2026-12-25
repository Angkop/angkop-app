const ANGKOP_API_URL = 'http://localhost:4000'
// The content script only runs on Angkop's own pages, so it shares their localStorage. The web
// app's AuthSyncProvider keeps the signed-in user's Supabase access token under this key.
const SESSION_TOKEN_KEY = 'angkop_session_token'
// On page load Supabase may still be refreshing an expired token, so wait briefly for a fresh one.
const TOKEN_WAIT_MS = 5000
const TOKEN_POLL_MS = 250
// The Express API call plus the ML-backed match-score computation behind it can
// occasionally run long - without a bound, a stuck request leaves the overlay waiting
// forever instead of failing fast.
const FETCH_TIMEOUT_MS = 8000

function scrapeDemoPlatform() {
  const listing = document.querySelector('[data-angkop-platform]')
  if (!listing) return null
  return {
    platform: listing.getAttribute('data-angkop-platform'),
    platformJobId: listing.getAttribute('data-angkop-platform-job-id'),
    title: listing.querySelector('.job-title')?.textContent?.trim() ?? document.title,
    company: listing.querySelector('.job-company')?.textContent?.trim() ?? 'Unknown Company',
    description: listing.querySelector('.job-description')?.textContent?.trim() ?? '',
    requiredSkills: Array.from(listing.querySelectorAll('.job-skill')).map((el) => el.textContent.trim()),
    url: window.location.href
  }
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timeout)
  }
}

class SignedOutError extends Error {}

function readFreshToken() {
  const token = window.localStorage.getItem(SESSION_TOKEN_KEY)
  if (!token) return null
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    // Treat a token within 10s of expiry as stale, so it doesn't lapse mid-request.
    return payload.exp * 1000 > Date.now() + 10000 ? token : null
  } catch {
    return null
  }
}

async function waitForToken() {
  const deadline = Date.now() + TOKEN_WAIT_MS
  for (;;) {
    const token = readFreshToken()
    if (token) return token
    if (Date.now() >= deadline) throw new SignedOutError('No signed-in session')
    await new Promise((resolve) => setTimeout(resolve, TOKEN_POLL_MS))
  }
}

// The user is identified only by the Bearer token; the API ignores any userId in the request.
async function authorizedFetch(url, options = {}) {
  const token = await waitForToken()
  const response = await fetchWithTimeout(url, {
    ...options,
    headers: { ...(options.headers ?? {}), Authorization: `Bearer ${token}` }
  })
  if (response.status === 401) throw new SignedOutError('Session rejected')
  return response
}

async function logEvent(job, eventType) {
  const response = await authorizedFetch(`${ANGKOP_API_URL}/api/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eventType, job })
  })
  if (!response.ok) throw new Error(`Failed to log ${eventType} event`)
  return response.json()
}

async function fetchMatchScore(jobId) {
  const response = await authorizedFetch(`${ANGKOP_API_URL}/api/match-score/${jobId}`)
  if (!response.ok) throw new Error('Failed to fetch match score')
  return response.json()
}

async function main() {
  const job = scrapeDemoPlatform()
  if (!job) {
    console.warn('[Angkop] Could not find a supported job listing on this page.')
    return
  }

  try {
    const { jobId } = await logEvent(job, 'view')
    const score = await fetchMatchScore(jobId)
    window.angkopRenderOverlay(score.hybridScore, {
      onSave: () => logEvent(job, 'save').catch((error) => console.error('[Angkop]', error)),
      onDismiss: () => logEvent(job, 'dismiss').catch((error) => console.error('[Angkop]', error))
    })
  } catch (error) {
    if (error instanceof SignedOutError) {
      window.angkopRenderSignedOutOverlay()
    } else if (error.name === 'AbortError') {
      console.error(`[Angkop] Request timed out after ${FETCH_TIMEOUT_MS}ms — is the Express API running on :4000?`)
    } else {
      console.error('[Angkop] Failed to compute match score — is the Express API running on :4000?', error)
    }
  }
}

main()
