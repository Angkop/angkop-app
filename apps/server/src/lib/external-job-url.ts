import { atsIdPrefix } from '../scripts/ingest/sources/ats'

export type ExternalAts = 'greenhouse' | 'lever' | 'ashby' | 'workable'

export type ExternalJobRef = {
  // The id Angkop's ingest stores this posting under.
  id: string
  ats: ExternalAts
  // The employer's board and the job's own id on that site, exactly as in the URL.
  slug: string
  jobId: string
}

type ExternalSite = {
  // The short ATS name used in our job ids; see atsIdPrefix.
  ats: ExternalAts
  hosts: string[]
  // Captures the employer's slug, then the job's id. Anything after the id (an /apply or
  // /application step) is the same job.
  path: RegExp
}

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'

// The external sites the browser extension runs on. Keep in step with the `matches` in
// apps/extension/manifest.json and JOB_PATHS in apps/extension/src/content/external.js. Each site
// is vetted in plans/support-external-sites.md before it is added.
const EXTERNAL_SITES: ExternalSite[] = [
  {
    ats: 'greenhouse',
    hosts: ['boards.greenhouse.io', 'job-boards.greenhouse.io'],
    path: /^\/([^/]+)\/jobs\/(\d+)(?:\/|$)/
  },
  { ats: 'lever', hosts: ['jobs.lever.co'], path: new RegExp(`^/([^/]+)/(${UUID})(?:/|$)`) },
  { ats: 'ashby', hosts: ['jobs.ashbyhq.com'], path: new RegExp(`^/([^/]+)/(${UUID})(?:/|$)`) },
  { ats: 'workable', hosts: ['apply.workable.com'], path: /^\/([^/]+)\/j\/([A-Z0-9]+)(?:\/|$)/ }
]

// Which posting an external URL shows, or null when it is not a job page on a supported site. Worked out from the URL alone, so nothing on the page is ever read.
export function parseExternalJobUrl(value: string): ExternalJobRef | null {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:') return null
    const site = EXTERNAL_SITES.find(({ hosts }) => hosts.includes(url.host))
    const match = site?.path.exec(url.pathname)
    if (!site || !match) return null
    const slug = decodeURIComponent(match[1])
    const jobId = match[2]
    return { id: `${atsIdPrefix(site.ats, slug)}${jobId}`, ats: site.ats, slug, jobId }
  } catch {
    // Not a URL, or a slug with broken percent-encoding.
    return null
  }
}
