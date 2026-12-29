// Runs on the external job sites listed in manifest.json. It reads the page's URL and nothing else:
// the server works out which Angkop job that is, and scores it from Angkop's own stored copy.
const JOB_ID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
const GREENHOUSE_JOB_PATH = /^\/[^/]+\/jobs\/\d+(?=\/|$)/
const UUID_JOB_PATH = new RegExp(`^/[^/]+/${JOB_ID}(?=/|$)`)
// Which paths are a single job, so a company's job list never triggers a request. Keep in step
// with EXTERNAL_SITES in apps/server/src/lib/external-job-url.ts.
const JOB_PATHS = {
  'boards.greenhouse.io': GREENHOUSE_JOB_PATH,
  'job-boards.greenhouse.io': GREENHOUSE_JOB_PATH,
  'jobs.lever.co': UUID_JOB_PATH,
  'jobs.ashbyhq.com': UUID_JOB_PATH,
  'apply.workable.com': /^\/[^/]+\/j\/[A-Z0-9]+(?=\/|$)/
}
// Ashby and Workable move between jobs without loading a new page, so the URL is watched.
const URL_CHECK_INTERVAL_MS = 1000
// A live score can take a few seconds. Quicker answers skip the loading message.
const LOADING_MESSAGE_DELAY_MS = 800
const ANGKOP_WEB_URL = globalThis.ANGKOP_CONFIG.webUrl

window.angkopIsExternalSite = true

let currentJobPath = null
let signedOut = false

// The job's own path, without a trailing /apply or /application step, or null when this page
// isn't a single job.
function readJobPath() {
  return JOB_PATHS[window.location.host]?.exec(window.location.pathname)?.[0] ?? null
}

async function act(jobId, action) {
  const result = await chrome.runtime.sendMessage({ type: 'job-action', jobId, action })
  if (result.status !== 'done') throw new Error(`Could not record ${action}`)
}

// Adds a job Angkop doesn't have to the user's Applications, then shows it like any other job.
async function saveExternal(jobPath) {
  const result = await chrome.runtime.sendMessage({
    type: 'save-external',
    url: window.location.origin + jobPath
  })
  if (result.status !== 'done') throw new Error('Could not save this job')
  if (jobPath === currentJobPath) loadScore(jobPath)
}

async function showScore(jobPath) {
  const loadingTimer = setTimeout(() => {
    if (jobPath === currentJobPath) window.angkopRenderMessageOverlay('Checking how well this job matches your profile.')
  }, LOADING_MESSAGE_DELAY_MS)
  let result
  try {
    result = await chrome.runtime.sendMessage({
      type: 'load-job',
      url: window.location.origin + jobPath
    })
  } finally {
    clearTimeout(loadingTimer)
  }
  // The user moved to another job while this one was loading.
  if (jobPath !== currentJobPath) return

  signedOut = result.status === 'signed-out'
  if (result.status === 'scored') {
    window.angkopRenderOverlay(result.hybridScore, {
      onSave: () => act(result.jobId, 'save'),
      onApply: () => act(result.jobId, 'apply'),
      onDismiss: () => act(result.jobId, 'dismiss')
    }, { saved: result.saved })
  } else if (result.status === 'scored-live') {
    window.angkopRenderOverlay(result.hybridScore, { onSave: () => saveExternal(jobPath) }, {
      note: 'This job is not in Angkop yet. Save it to track it in your Applications.'
    })
  } else if (signedOut) {
    window.angkopRenderSignedOutOverlay(ANGKOP_WEB_URL)
  } else if (result.status === 'unknown-job') {
    window.angkopRenderMessageOverlay('Angkop could not find this job posting. It may have closed.')
  } else if (result.status === 'limit-reached') {
    window.angkopRenderMessageOverlay('You have checked many new jobs in the past hour. Try this one again later.')
  } else {
    window.angkopRenderMessageOverlay('Angkop could not load your match score. Reload the page to try again.')
  }
}

// The service worker couldn't be reached at all, so say so instead of leaving the page blank.
function loadScore(jobPath) {
  showScore(jobPath).catch((error) => {
    console.error('[Angkop]', error)
    if (jobPath !== currentJobPath) return
    window.angkopRenderMessageOverlay('Angkop could not start. Reload the extension, then reload this page.')
  })
}

function checkPage() {
  // Set once the extension is reloaded or removed: this page's copy can't reach it any more.
  if (!chrome.runtime?.id) {
    clearInterval(urlTimer)
    return
  }
  const jobPath = readJobPath()
  if (jobPath === currentJobPath) return
  currentJobPath = jobPath
  signedOut = false
  window.angkopRemoveOverlay()
  if (jobPath) loadScore(jobPath)
}

const urlTimer = setInterval(checkPage, URL_CHECK_INTERVAL_MS)
checkPage()

// Coming back from signing in on the Angkop tab.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && signedOut && currentJobPath) {
    loadScore(currentJobPath)
  }
})
