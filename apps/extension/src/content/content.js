// Runs on Angkop's own pages and adds the match score to a job's page. Like external.js it only
// works out which job is open; the service worker makes the API calls.
//
// Views are not logged here: the listing page logs its own, and doing both would count them twice.
const LISTING_PATH = /^\/listings\/([^/]+)\/?$/
// The web app moves between pages without loading a new one, so the URL is watched.
const LISTING_CHECK_INTERVAL_MS = 1000
// On page load Supabase may still be refreshing an expired token, and session-sync.js hands it over
// only after that, so "signed out" is believed only once this long has passed.
const SESSION_WAIT_MS = 5000
const SESSION_RETRY_MS = 500
const LISTING_LOADING_DELAY_MS = 800
const WEB_TOKEN_KEY = 'angkop_session_token'

let currentListingId = null
let isShowingSignedOut = false

function readListingId() {
  const match = LISTING_PATH.exec(window.location.pathname)
  return match ? decodeURIComponent(match[1]) : null
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function requestListingScore(jobId) {
  const deadline = Date.now() + SESSION_WAIT_MS
  for (;;) {
    const result = await chrome.runtime.sendMessage({ type: 'load-listing', jobId })
    const mayStillSignIn = window.localStorage.getItem(WEB_TOKEN_KEY) !== null && Date.now() < deadline
    if (result.status !== 'signed-out' || !mayStillSignIn || jobId !== currentListingId) return result
    await wait(SESSION_RETRY_MS)
  }
}

async function actOnListing(jobId, action) {
  const result = await chrome.runtime.sendMessage({ type: 'job-action', jobId, action })
  if (result.status !== 'done') throw new Error(`Could not record ${action}`)
}

async function showListingScore(jobId) {
  const loadingTimer = setTimeout(() => {
    if (jobId === currentListingId) {
      window.angkopRenderMessageOverlay('Checking how well this job matches your profile.')
    }
  }, LISTING_LOADING_DELAY_MS)
  let result
  try {
    result = await requestListingScore(jobId)
  } finally {
    clearTimeout(loadingTimer)
  }
  // The user moved to another page while this one was loading.
  if (jobId !== currentListingId) return

  isShowingSignedOut = result.status === 'signed-out'
  if (result.status === 'scored') {
    window.angkopRenderOverlay(result.hybridScore, {
      onSave: () => actOnListing(jobId, 'save'),
      onApply: () => actOnListing(jobId, 'apply'),
      onDismiss: () => actOnListing(jobId, 'dismiss')
    }, { saved: result.saved })
  } else if (isShowingSignedOut) {
    window.angkopRenderSignedOutOverlay()
  } else if (result.status === 'unknown-job') {
    window.angkopRemoveOverlay()
  } else {
    window.angkopRenderMessageOverlay('Angkop could not load your match score. Reload the page to try again.')
  }
}

function loadListingScore(jobId) {
  showListingScore(jobId).catch((error) => {
    console.error('[Angkop]', error)
    if (jobId !== currentListingId) return
    window.angkopRenderMessageOverlay('Angkop could not start. Reload the extension, then reload this page.')
  })
}

function checkListing() {
  // Set once the extension is reloaded or removed: this page's copy can't reach it any more.
  if (!chrome.runtime?.id) {
    clearInterval(listingTimer)
    return
  }
  const jobId = readListingId()
  if (jobId === currentListingId) {
    // Signed in from this tab or another one since the card asked for it.
    if (jobId && isShowingSignedOut && window.localStorage.getItem(WEB_TOKEN_KEY)) {
      isShowingSignedOut = false
      loadListingScore(jobId)
    }
    return
  }
  currentListingId = jobId
  isShowingSignedOut = false
  window.angkopRemoveOverlay()
  if (jobId) loadListingScore(jobId)
}

const listingTimer = setInterval(checkListing, LISTING_CHECK_INTERVAL_MS)
checkListing()
