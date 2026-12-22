import type { EmploymentType } from '@prisma/client'
import { RECRUITEE_COMPANIES } from '../ats-companies'
import { fetchAtsSource, onePage, type AtsPosting } from './ats'
import { isRecord, joinParts, stringOrNull } from './json'
import type { SourceFetchResult } from '../types'

// Recruitee careers site API: https://docs.recruitee.com/reference/offers
function boardUrl(slug: string): string {
  return `https://${encodeURIComponent(slug)}.recruitee.com/api/offers/`
}

// `employment_type_code` values look like `fulltime_permanent`, `parttime_fixed_term`,
// `contract`, `internship`, `freelance`.
function mapEmploymentCode(code: string | null): EmploymentType | null {
  if (!code) return null
  if (code.startsWith('fulltime')) return 'FULL_TIME'
  if (code.startsWith('parttime')) return 'PART_TIME'
  if (code.startsWith('contract') || code.startsWith('temporary')) return 'CONTRACT'
  if (code.startsWith('intern')) return 'INTERNSHIP'
  if (code.startsWith('freelance')) return 'FREELANCE'
  return null
}

export function parseRecruiteeBoard(body: unknown): AtsPosting[] | null {
  if (!isRecord(body) || !Array.isArray(body.offers)) return null

  const postings: AtsPosting[] = []
  for (const offer of body.offers) {
    if (!isRecord(offer)) continue
    const title = stringOrNull(offer.title)
    const url = stringOrNull(offer.careers_url)
    if ((typeof offer.id !== 'number' && typeof offer.id !== 'string') || !title || !url) continue

    // One offer can be open in several countries; `location` is only the first of them.
    const locations: string[] = []
    const primary = stringOrNull(offer.location)
    if (primary) locations.push(primary)
    if (Array.isArray(offer.locations)) {
      for (const location of offer.locations) {
        if (!isRecord(location)) continue
        const text = joinParts([location.city, location.state, location.country])
        if (text && !locations.includes(text)) locations.push(text)
      }
    }

    const description = [stringOrNull(offer.description), stringOrNull(offer.requirements)]
      .filter((part): part is string => part !== null)
      .join('')
    postings.push({
      jobId: String(offer.id),
      title,
      url,
      locations,
      descriptionHtml: description,
      workSetup: offer.remote === true ? 'REMOTE' : offer.hybrid === true ? 'HYBRID' : offer.on_site === true ? 'ONSITE' : null,
      employmentType: mapEmploymentCode(stringOrNull(offer.employment_type_code))
    })
  }
  return postings
}

export function fetchRecruitee(): Promise<SourceFetchResult> {
  return fetchAtsSource({
    ats: 'recruitee',
    sourceName: 'Recruitee',
    companies: RECRUITEE_COMPANIES,
    pageUrl: boardUrl,
    parsePage: (body) => onePage(parseRecruiteeBoard(body))
  })
}
