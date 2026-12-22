// Decides whether an ATS location string ties a role to the Philippines. Company boards are
// global, so most of what the ATS sources fetch is discarded here.
//
// Adapted from SimplifyTrabaho's pipeline/src/filter.ts
// (https://github.com/yanicells/SimplifyTrabaho, MIT licence). Add a keyword when the
// rejected-locations sample in the ingest logs shows a Philippine place being missed.

const PH_LOCATION_KEYWORDS = [
  // Country
  'philippines',
  'pilipinas',
  'ph',
  // Metros and cities
  'ncr',
  'national capital region',
  'metro manila',
  'manila',
  'makati',
  'taguig',
  'bgc',
  'bonifacio global city',
  'quezon city',
  'pasig',
  'ortigas',
  'mandaluyong',
  'pasay',
  'parañaque',
  'paranaque',
  'alabang',
  'muntinlupa',
  'cebu',
  'davao',
  'iloilo',
  'bacolod',
  'baguio',
  'clark',
  'pampanga',
  'laguna',
  'santa rosa',
  'cavite',
  'batangas',
  'cagayan de oro',
  // Island groups and provinces
  'visayas',
  'mindanao',
  'bohol'
]

// US state names, matched only as their own comma-separated part ("Manila, Arkansas"), so a
// Philippine place that contains one ("California Garden Square, Mandaluyong") still passes.
const US_STATE_NAMES = [
  'alabama', 'alaska', 'arizona', 'arkansas', 'california', 'colorado', 'connecticut', 'delaware',
  'district of columbia', 'florida', 'georgia', 'hawaii', 'idaho', 'illinois', 'indiana', 'iowa',
  'kansas', 'kentucky', 'louisiana', 'maine', 'maryland', 'massachusetts', 'michigan', 'minnesota',
  'mississippi', 'missouri', 'montana', 'nebraska', 'nevada', 'new hampshire', 'new jersey',
  'new mexico', 'new york', 'north carolina', 'north dakota', 'ohio', 'oklahoma', 'oregon',
  'pennsylvania', 'rhode island', 'south carolina', 'south dakota', 'tennessee', 'texas', 'utah',
  'vermont', 'virginia', 'washington', 'west virginia', 'wisconsin', 'wyoming'
]

// Other countries' namesakes of the keywords above: India's and Canada's own National Capital
// Regions ("Gurugram, Delhi NCR") and the Santa Rosas of Latin America.
const FOREIGN_MARKERS = [
  'india', 'delhi', 'noida', 'gurugram', 'gurgaon', 'canada', 'ottawa', 'argentina', 'la pampa',
  'mexico', 'guatemala', 'honduras', 'el salvador', 'bolivia', 'peru', 'perú', 'paraguay', 'brazil',
  'brasil'
]

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// Unicode-aware word boundaries instead of \b, which treats accented letters as non-word
// characters, so the "ph" in Vietnamese "Thành phố" would otherwise match the country code.
function wordPattern(words: string[]): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${words.map(escapeRegExp).join('|')})(?![\\p{L}\\p{N}])`, 'iu')
}

const PH_PATTERN = wordPattern(PH_LOCATION_KEYWORDS)
const PH_COUNTRY = /\b(?:philippines|pilipinas)\b/i
// An uppercase PH token names the country outright ("PH - Manila", "India & PH (Remote)").
const PH_CODE = /(?<![\p{L}\p{N}])PH(?![\p{L}\p{N}])/u

// Vetoes for city names the Philippines shares with other places ("Santa Rosa, CA",
// "Laguna Hills, CA", "Clark, NJ"). They only apply when the country isn't named.
const US_MARKER = /\b(?:united states|usa|u\.s\.a?)(?![\p{L}.])/iu
const STATE_CODE = /,\s*(?!PH\b|MM\b)[A-Z]{2}(?!\p{L})/u
const US_STATE = new RegExp(`,\\s*(?:${US_STATE_NAMES.join('|')})\\s*(?:[,(]|$)`, 'i')
const FOREIGN_MARKER = wordPattern(FOREIGN_MARKERS)

export function isPhilippineLocation(location: string): boolean {
  if (!PH_PATTERN.test(location)) return false
  if (PH_COUNTRY.test(location) || PH_CODE.test(location)) return true
  return ![US_MARKER, STATE_CODE, US_STATE, FOREIGN_MARKER].some((veto) => veto.test(location))
}
