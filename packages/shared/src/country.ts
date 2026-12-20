export const REMOTE_COUNTRY_CODE = 'REMOTE'
export const UNSPECIFIED_COUNTRY_CODE = 'UNSPECIFIED'
export const HOME_COUNTRY_CODE = 'PH'

export type CountryOption = {
  code: string
  label: string
  count: number
}

const NON_COUNTRY_REGION_CODES = new Set(['AA', 'EU', 'EZ', 'UN', 'ZZ'])

// Two-letter US state abbreviations that are also ISO country codes. "San Francisco, CA" is California,
// so one of these counts as a country only when it is the whole location ("CA").
const US_STATE_COUNTRY_CODE_COLLISIONS = new Set(
  'AL AR AZ CA CO DE GA ID IL IN KY LA MA MD ME MN MO MS MT NC NE PA SC SD TN VA'.split(' ')
)

const REMOTE_WORDS = new Set([
  'remote',
  'remote job',
  'fully remote',
  'worldwide',
  'anywhere',
  'global',
  'homeoffice',
  'home office',
  'work from home',
  'wfh'
])

const SEGMENT_SEPARATOR = /\s*(?:[,;/|]|\s-\s|\sor\s|\s&\s)\s*/i
const COUNTRY_CODE_PREFIX = /^([A-Z]{2})-(.+)$/
const PARENTHESES = /\([^)]*\)/g
const POSTAL_CODE = /\b\d{4,6}\b/g
const LEADING_FILLER = /^(?:all|the|remote in|based in)\s+/
const TRAILING_FILLER = /\s+(?:only|office|hq|büro|buro|area|region)$/

const ALIASES: Record<string, string> = {
  usa: 'US',
  us: 'US',
  'u.s.': 'US',
  'u.s.a.': 'US',
  'united states of america': 'US',
  uk: 'GB',
  'u.k.': 'GB',
  'great britain': 'GB',
  britain: 'GB',
  england: 'GB',
  scotland: 'GB',
  wales: 'GB',
  'northern ireland': 'GB',
  deutschland: 'DE',
  schweiz: 'CH',
  suisse: 'CH',
  svizzera: 'CH',
  nederland: 'NL',
  holland: 'NL',
  osterreich: 'AT',
  espana: 'ES',
  'czech republic': 'CZ',
  pilipinas: 'PH',
  'republic of the philippines': 'PH',
  'national capital region': 'PH',
  ncr: 'PH',
  'metro manila': 'PH'
}

// Cities and regions that show up on their own in ingested locations, mostly from Arbeitnow.
const PLACES: Record<string, string> = {
  berlin: 'DE',
  munich: 'DE',
  munchen: 'DE',
  hamburg: 'DE',
  frankfurt: 'DE',
  'frankfurt am main': 'DE',
  stuttgart: 'DE',
  dusseldorf: 'DE',
  koln: 'DE',
  cologne: 'DE',
  leipzig: 'DE',
  nuremberg: 'DE',
  nurnberg: 'DE',
  dortmund: 'DE',
  heidelberg: 'DE',
  karlsruhe: 'DE',
  mannheim: 'DE',
  mainz: 'DE',
  bonn: 'DE',
  bochum: 'DE',
  dresden: 'DE',
  augsburg: 'DE',
  braunschweig: 'DE',
  bremen: 'DE',
  aachen: 'DE',
  kiel: 'DE',
  essen: 'DE',
  hanover: 'DE',
  hannover: 'DE',
  wurzburg: 'DE',
  potsdam: 'DE',
  darmstadt: 'DE',
  freiburg: 'DE',
  wolfsburg: 'DE',
  chemnitz: 'DE',
  osnabruck: 'DE',
  mulheim: 'DE',
  offenburg: 'DE',
  bavaria: 'DE',
  bayern: 'DE',
  hesse: 'DE',
  hessen: 'DE',
  'baden-wurttemberg': 'DE',
  'nordrhein-westfalen': 'DE',
  'north rhine-westphalia': 'DE',
  london: 'GB',
  'greater london': 'GB',
  manchester: 'GB',
  oxford: 'GB',
  cambridge: 'GB',
  'milton keynes': 'GB',
  abingdon: 'GB',
  westminster: 'GB',
  paris: 'FR',
  'ile-de-france': 'FR',
  lyon: 'FR',
  lille: 'FR',
  montpellier: 'FR',
  'saint-denis': 'FR',
  orly: 'FR',
  zurich: 'CH',
  basel: 'CH',
  bern: 'CH',
  geneva: 'CH',
  geneve: 'CH',
  lausanne: 'CH',
  zug: 'CH',
  amsterdam: 'NL',
  rotterdam: 'NL',
  utrecht: 'NL',
  'noord-holland': 'NL',
  'zuid-holland': 'NL',
  sydney: 'AU',
  manila: 'PH',
  makati: 'PH',
  taguig: 'PH',
  'quezon city': 'PH',
  pasig: 'PH',
  'cebu city': 'PH',
  'bonifacio global city': 'PH'
}

function toLookupKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

function buildCountryNameLookup(): Map<string, string> {
  const lookup = new Map<string, string>()
  const displayNames = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' })
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  for (const first of letters) {
    for (const second of letters) {
      const code = `${first}${second}`
      // Retired codes (DD, FX, UK) are canonicalized to the current one and share its name.
      if (NON_COUNTRY_REGION_CODES.has(code) || new Intl.Locale(`und-${code}`).region !== code) continue
      const name = displayNames.of(code)
      if (name) lookup.set(toLookupKey(name), code)
    }
  }
  for (const [name, code] of Object.entries({ ...PLACES, ...ALIASES })) lookup.set(name, code)
  return lookup
}

const COUNTRY_BY_NAME = buildCountryNameLookup()
const COUNTRY_CODES = new Set(COUNTRY_BY_NAME.values())

function cleanSegment(segment: string): string {
  return toLookupKey(segment.replace(POSTAL_CODE, '')).replace(LEADING_FILLER, '').replace(TRAILING_FILLER, '').trim()
}

function matchCountryCode(segment: string, isWholeLocation: boolean): string | null {
  const trimmed = segment.trim()
  if (/^[A-Z]{2}$/.test(trimmed) && COUNTRY_CODES.has(trimmed)) {
    return isWholeLocation || !US_STATE_COUNTRY_CODE_COLLISIONS.has(trimmed) ? trimmed : null
  }

  const prefixMatch = COUNTRY_CODE_PREFIX.exec(trimmed)
  if (prefixMatch && COUNTRY_CODES.has(prefixMatch[1])) return prefixMatch[1]

  return COUNTRY_BY_NAME.get(cleanSegment(trimmed)) ?? null
}

// For a segment with extra words around the place ("Hinwil Switzerland", "Berlin Boppstr."). Only tried when no
// segment matched as a whole, so "New South Wales, Australia" stays Australia.
function matchCountryCodeByEdgeWord(segment: string): string | null {
  const words = cleanSegment(segment).split(' ')
  if (words.length < 2) return null
  return COUNTRY_BY_NAME.get(words[words.length - 1]) ?? COUNTRY_BY_NAME.get(words[0]) ?? null
}

// Turns a job's free-text location into ISO 3166-1 alpha-2 country codes, or one of the REMOTE / UNSPECIFIED
// buckets when no country can be read from it. See the rule in issue #14.
export function getLocationCountries(location: string | null | undefined, isRemote = false): string[] {
  const text = location?.trim() ?? ''
  const withoutParentheses = text.replace(PARENTHESES, ' ').trim()
  const segments = withoutParentheses.split(SEGMENT_SEPARATOR)
  const isSingleSegment = segments.length === 1

  const codes = new Set<string>()
  for (const segment of segments) {
    const code = matchCountryCode(segment, isSingleSegment)
    if (code) codes.add(code)
  }
  if (codes.size === 0) {
    for (const segment of segments) {
      const code = matchCountryCodeByEdgeWord(segment)
      if (code) codes.add(code)
    }
  }
  if (codes.size > 0) return [...codes]

  const describesRemote = REMOTE_WORDS.has(toLookupKey(withoutParentheses)) || /\bremote\b/i.test(text)
  if (describesRemote || (text === '' && isRemote)) return [REMOTE_COUNTRY_CODE]
  return [UNSPECIFIED_COUNTRY_CODE]
}

const COUNTRY_LABELS = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'code' })

export function getCountryLabel(code: string): string {
  if (code === REMOTE_COUNTRY_CODE) return 'Remote'
  if (code === UNSPECIFIED_COUNTRY_CODE) return 'Unspecified'
  return COUNTRY_LABELS.of(code) ?? code
}

function getCountrySortRank(code: string): number {
  if (code === HOME_COUNTRY_CODE) return 0
  if (code === REMOTE_COUNTRY_CODE) return 2
  if (code === UNSPECIFIED_COUNTRY_CODE) return 3
  return 1
}

// The home country first, then the other countries by how many jobs they have, with Remote and Unspecified last.
export function compareCountryOptions(first: CountryOption, second: CountryOption): number {
  return (
    getCountrySortRank(first.code) - getCountrySortRank(second.code) ||
    second.count - first.count ||
    first.label.localeCompare(second.label)
  )
}
