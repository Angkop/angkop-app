import { USER_AGENT } from '../ingest/constants'
import { sleep } from '../ingest/http'
import { isRecord, stringOrNull } from '../ingest/sources/json'
import { ESCO_API_URL, ESCO_FETCH_TIMEOUT_MS, ESCO_PAGE_RETRIES, ESCO_PAGE_SIZE } from './constants'

export type EscoSkill = {
  uri: string
  // ESCO's title with any trailing qualifier removed: "Python (computer programming)" -> "Python".
  name: string
}

export type EscoOccupation = {
  uri: string
  title: string
  description: string
  essentialSkills: EscoSkill[]
  optionalSkills: EscoSkill[]
}

export type EscoPage = {
  occupations: EscoOccupation[]
  // How many occupations ESCO says it has in total.
  total: number
}

// ESCO disambiguates some titles in brackets ("Java (computer programming)", "Python (computer
// programming)"). Job postings and profiles say just "Java", so the bracket is dropped.
export function cleanSkillName(title: string): string {
  const cleaned = title.replace(/\s*\([^()]*\)\s*$/, '').trim()
  return cleaned || title.trim()
}

function readSkills(links: Record<string, unknown>, key: string): EscoSkill[] {
  const raw = links[key]
  if (!Array.isArray(raw)) return []
  const skills: EscoSkill[] = []
  for (const entry of raw) {
    if (!isRecord(entry)) continue
    const uri = stringOrNull(entry.uri)
    const title = stringOrNull(entry.title)
    if (uri && title) skills.push({ uri, name: cleanSkillName(title) })
  }
  return skills
}

function readEnglishDescription(value: unknown): string {
  if (!isRecord(value)) return ''
  const english = value.en ?? value['en-us']
  return isRecord(english) ? (stringOrNull(english.literal) ?? '') : ''
}

export function parseEscoPage(body: unknown): EscoPage {
  if (!isRecord(body) || !isRecord(body._embedded) || !Array.isArray(body._embedded.results)) {
    throw new Error('ESCO answered with an unexpected shape')
  }
  const occupations: EscoOccupation[] = []
  for (const result of body._embedded.results) {
    if (!isRecord(result)) continue
    const uri = stringOrNull(result.uri)
    const title = stringOrNull(result.title)
    if (!uri || !title) continue
    const links = isRecord(result._links) ? result._links : {}
    occupations.push({
      uri,
      title,
      description: readEnglishDescription(result.description),
      essentialSkills: readSkills(links, 'hasEssentialSkill'),
      optionalSkills: readSkills(links, 'hasOptionalSkill')
    })
  }
  return { occupations, total: typeof body.total === 'number' ? body.total : 0 }
}

// One page of English occupations, with their skills. ESCO's `offset` is a page number, not an
// item offset. Obsolete occupations are left out by ESCO itself (viewObsolete defaults to false).
export async function fetchEscoOccupationPage(page: number): Promise<EscoPage> {
  const url = `${ESCO_API_URL}/search?type=occupation&language=en&full=true&limit=${ESCO_PAGE_SIZE}&offset=${page}`
  let lastError: unknown = null
  for (let attempt = 0; attempt <= ESCO_PAGE_RETRIES; attempt++) {
    if (attempt > 0) await sleep(5000 * attempt)
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(ESCO_FETCH_TIMEOUT_MS)
      })
      if (response.status >= 500) {
        lastError = new Error(`ESCO responded with status ${response.status}`)
        continue
      }
      if (!response.ok) throw new Error(`ESCO responded with status ${response.status}`)
      return parseEscoPage(await response.json())
    } catch (error) {
      lastError = error
    }
  }
  throw lastError instanceof Error ? lastError : new Error('ESCO page could not be read')
}
