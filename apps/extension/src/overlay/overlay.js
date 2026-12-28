// Renders the match-score badge, using the same thresholds/labels as the dashboard
// (packages/shared's getMatchLabel): green >= 70%, yellow 40-69%, red < 40%, always
// paired with a label — see .claude/rules/design.md.
const ANGKOP_OVERLAY_ID = 'angkop-match-overlay'

function angkopRemoveOverlay() {
  document.getElementById(ANGKOP_OVERLAY_ID)?.remove()
}

// An empty titled panel, replacing any earlier one. It sits in a closed shadow root, so the
// page's styles can't reach it and the page's scripts can't read the user's score.
function angkopCreatePanel() {
  angkopRemoveOverlay()

  const host = document.createElement('div')
  host.id = ANGKOP_OVERLAY_ID
  // External sites put their own Apply button at the top right, so the panel goes below it there.
  const edge = window.angkopIsExternalSite ? 'bottom' : 'top'
  host.style.cssText = `all: initial; position: fixed; ${edge}: 16px; right: 16px; z-index: 2147483647;`

  const panel = document.createElement('div')
  panel.style.cssText = [
    'background: #fff', 'color: #111', 'font-family: system-ui, sans-serif',
    'padding: 12px 14px', 'border-radius: 12px', 'box-shadow: 0 4px 16px rgba(0,0,0,0.18)',
    'display: flex', 'flex-direction: column', 'gap: 8px', 'min-width: 200px', 'max-width: 260px',
    'border: 1px solid rgba(0,0,0,0.08)'
  ].join(';')

  const header = document.createElement('div')
  header.style.cssText = 'display:flex; align-items:center; justify-content:space-between; gap:12px;'

  const titleEl = document.createElement('div')
  titleEl.textContent = 'Angkop Match Score'
  titleEl.style.cssText = 'font-size:11px; text-transform:uppercase; letter-spacing:0.04em; color:#666;'

  const closeButton = document.createElement('button')
  closeButton.textContent = '×'
  closeButton.setAttribute('aria-label', 'Close match score')
  closeButton.style.cssText = 'border:0; background:none; padding:0 4px; font-size:18px; line-height:1; color:#666; cursor:pointer;'
  closeButton.onclick = angkopRemoveOverlay

  header.append(titleEl, closeButton)
  panel.appendChild(header)
  host.attachShadow({ mode: 'closed' }).appendChild(panel)
  document.body.appendChild(host)
  return panel
}

function angkopCreateActionButton(label, doneLabel, action, onDone) {
  const button = document.createElement('button')
  button.textContent = label
  button.style.cssText = 'flex:1; font:inherit; font-size:12px; white-space:nowrap; color:#111; padding:6px 8px; border-radius:6px; border:1px solid #ddd; background:#f8f8f8; cursor:pointer;'
  button.onclick = async (event) => {
    // Ignore clicks a page's script made up.
    if (!event.isTrusted) return
    button.disabled = true
    try {
      await action()
      button.textContent = doneLabel
      onDone?.()
    } catch (error) {
      console.error('[Angkop]', error)
      button.textContent = `Retry ${label}`
      button.disabled = false
    }
  }
  return button
}

// Each handler returns a promise. onApply and onDismiss are optional: Angkop's own listing pages
// don't pass onApply, and a job Angkop doesn't have can only be saved.
function angkopRenderOverlay(hybridScore, handlers, { saved = false, note = '' } = {}) {
  const percent = Math.round(hybridScore * 100)
  let color = '#dc2626'
  let label = 'Weak Match'
  if (hybridScore >= 0.7) {
    color = '#16a34a'
    label = 'Strong Match'
  } else if (hybridScore >= 0.4) {
    color = '#ca8a04'
    label = 'Partial Match'
  }

  const scoreRow = document.createElement('div')
  scoreRow.style.cssText = 'display:flex; align-items:center; gap:8px;'

  const badge = document.createElement('span')
  badge.textContent = `${percent}%`
  badge.style.cssText = `background:${color}; color:#fff; font-weight:700; font-size:13px; padding:4px 10px; border-radius:999px;`

  const labelEl = document.createElement('span')
  labelEl.textContent = label
  labelEl.style.cssText = 'font-size:13px; color:#444;'
  scoreRow.append(badge, labelEl)

  const buttonRow = document.createElement('div')
  buttonRow.style.cssText = 'display:flex; flex-wrap:wrap; gap:6px;'
  const saveButton = angkopCreateActionButton('Save Job', 'Job Saved', handlers.onSave)
  if (saved) {
    saveButton.textContent = 'Job Saved'
    saveButton.disabled = true
  }
  buttonRow.appendChild(saveButton)
  if (handlers.onApply) {
    buttonRow.appendChild(angkopCreateActionButton('Mark Applied', 'Marked Applied', handlers.onApply))
  }
  if (handlers.onDismiss) {
    buttonRow.appendChild(
      angkopCreateActionButton('Dismiss Job', 'Job Dismissed', handlers.onDismiss, angkopRemoveOverlay)
    )
  }

  const panel = angkopCreatePanel()
  panel.appendChild(scoreRow)
  if (note) {
    const noteEl = document.createElement('div')
    noteEl.textContent = note
    noteEl.style.cssText = 'font-size:12px; color:#555; line-height:1.4;'
    panel.appendChild(noteEl)
  }
  panel.appendChild(buttonRow)
}

function angkopRenderMessageOverlay(message) {
  const messageEl = document.createElement('div')
  messageEl.textContent = message
  messageEl.style.cssText = 'font-size:13px; color:#444; line-height:1.4;'
  const panel = angkopCreatePanel()
  panel.appendChild(messageEl)
  return panel
}

// Shown when there is no signed-in session: scores are personal, so there is nothing to show
// until the user signs in on the dashboard. `signInUrl` adds a link there, for external sites.
function angkopRenderSignedOutOverlay(signInUrl) {
  const panel = angkopRenderMessageOverlay('Sign in to Angkop to see how well this job matches your profile.')
  if (!signInUrl) return

  const link = document.createElement('a')
  link.textContent = 'Open Angkop'
  link.href = signInUrl
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.style.cssText = 'font-size:13px; font-weight:600; color:#111;'
  panel.appendChild(link)
}

window.angkopRemoveOverlay = angkopRemoveOverlay
window.angkopRenderOverlay = angkopRenderOverlay
window.angkopRenderMessageOverlay = angkopRenderMessageOverlay
window.angkopRenderSignedOutOverlay = angkopRenderSignedOutOverlay
