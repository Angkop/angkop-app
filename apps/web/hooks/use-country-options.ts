import { useEffect, useMemo, useState } from 'react'
import type { CountryOption } from '@angkop/shared'
import type { FieldOption } from '@/components/common/form/types'
import { getListingCountries } from '@/lib/jobs-api'

// One request per browser session, since the countries only change when the nightly ingest runs. A failure or an
// empty answer isn't kept, so the next mount tries again instead of leaving the filter empty until a full reload.
let countryOptionsRequest: Promise<CountryOption[]> | null = null

function loadCountryOptions(): Promise<CountryOption[]> {
  if (countryOptionsRequest) return countryOptionsRequest
  const request = getListingCountries()
    .catch(() => [])
    .then((countries) => {
      if (countries.length === 0) countryOptionsRequest = null
      return countries
    })
  countryOptionsRequest = request
  return request
}

// The country filter's options, already ordered by the server: the Philippines first, Remote and Unspecified last.
export function useCountryOptions() {
  const [countries, setCountries] = useState<CountryOption[] | null>(null)

  useEffect(() => {
    let isCurrent = true
    loadCountryOptions().then((loaded) => {
      if (isCurrent) setCountries(loaded)
    })
    return () => {
      isCurrent = false
    }
  }, [])

  const options = useMemo<FieldOption[]>(() => {
    const result: FieldOption[] = []
    for (const { code, label, count } of countries ?? []) result.push({ value: code, label: `${label} (${count})` })
    return result
  }, [countries])

  return { options, isLoading: countries === null }
}
