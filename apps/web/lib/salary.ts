import { SALARY_PERIOD_SUFFIXES, type SalaryPeriod } from '@angkop/shared'

// Most listings are Philippine jobs, and international sources always store their currency, so a
// salary stored without one is read as pesos.
const DEFAULT_SALARY_CURRENCY = 'PHP'

type SalaryFields = {
  salaryMin: number | null
  salaryMax: number | null
  salaryCurrency: string | null
  salaryPeriod: SalaryPeriod | null
}

// `compact` shortens the amounts for scanning a list ("₱80K - ₱120K/mo"); the full form is for a
// posting's own page ("₱80,000 - ₱120,000/mo").
export function formatSalaryRange(listing: SalaryFields, { compact = false }: { compact?: boolean } = {}): string | null {
  const { salaryMin, salaryMax } = listing
  if (salaryMin === null && salaryMax === null) return null
  const currency = listing.salaryCurrency ?? DEFAULT_SALARY_CURRENCY
  const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    // Both bounds set explicitly: left to defaults, Node and browsers disagree on compact
    // currency decimals ("$100.0" vs "$100"), which breaks hydration.
    minimumFractionDigits: 0,
    maximumFractionDigits: compact ? 1 : 0,
    ...(compact ? { notation: 'compact' } : {})
  })
  const suffix = listing.salaryPeriod ? SALARY_PERIOD_SUFFIXES[listing.salaryPeriod] : ''
  if (salaryMin !== null && salaryMax !== null) {
    return `${formatter.format(salaryMin)} - ${formatter.format(salaryMax)}${suffix}`
  }
  // A posting with a single amount is stored as the minimum, so only a lone maximum is a limit.
  if (salaryMin !== null) return `${formatter.format(salaryMin)}${suffix}`
  return `Up to ${formatter.format(salaryMax ?? 0)}${suffix}`
}
