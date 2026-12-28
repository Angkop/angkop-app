// Runs on Angkop's own pages. Hands the signed-in user's access token to the service worker, which
// needs it to score jobs on external sites, where Angkop's localStorage can't be reached. Only the
// 1-hour access token is shared, never Supabase's refresh token.
const SYNCED_TOKEN_KEY = 'angkop_session_token'
// The page that changes localStorage gets no `storage` event for it, so sign-in, token refresh and
// sign-out are picked up by checking.
const SYNC_INTERVAL_MS = 2000

let lastSyncedToken

async function syncToken() {
  const token = window.localStorage.getItem(SYNCED_TOKEN_KEY)
  if (token === lastSyncedToken) return
  try {
    await chrome.runtime.sendMessage({ type: 'session', token })
    lastSyncedToken = token
  } catch {
    // The service worker was restarting. The next check sends it again. After the extension is
    // reloaded this page's copy is cut off for good, so it stops.
    if (!chrome.runtime?.id) clearInterval(syncTimer)
  }
}

const syncTimer = setInterval(syncToken, SYNC_INTERVAL_MS)
syncToken()
