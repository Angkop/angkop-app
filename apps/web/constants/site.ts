// Link previews need absolute URLs. Vercel sets VERCEL_PROJECT_PRODUCTION_URL (no protocol) on every
// deployment, so this follows the production domain if it changes.
export const SITE_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : 'http://localhost:3000'

export const SITE_NAME = 'Angkop'
export const SITE_DESCRIPTION =
  "Angkop ranks job postings against your real skills and experience, then shows you exactly what's missing for the ones you want."

export const EXTENSION_STORE_URL =
  'https://chromewebstore.google.com/detail/angkop-job-match/fmhoapgnfganchegfnlplplnlnahdhmi'
