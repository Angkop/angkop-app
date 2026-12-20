import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  compareCountryOptions,
  getCountryLabel,
  getLocationCountries,
  REMOTE_COUNTRY_CODE,
  UNSPECIFIED_COUNTRY_CODE
} from '@angkop/shared'

test('PH, Philippines and Philippines (Remote) are the same country', () => {
  assert.deepEqual(getLocationCountries('PH'), ['PH'])
  assert.deepEqual(getLocationCountries('Philippines'), ['PH'])
  assert.deepEqual(getLocationCountries('Philippines (Remote)'), ['PH'])
  assert.deepEqual(getLocationCountries('philippines'), ['PH'])
})

test('Headcount Labs city and country pairs read as the Philippines', () => {
  assert.deepEqual(getLocationCountries('Manila, PH'), ['PH'])
  assert.deepEqual(getLocationCountries('QUEZON CITY, PH'), ['PH'])
  assert.deepEqual(getLocationCountries('Cebu, Cebu City, Lapu-Lapu City, Mandaue City, PH'), ['PH'])
  assert.deepEqual(getLocationCountries('National Capital Region (NCR), PH'), ['PH'])
})

test('worldwide and remote locations go to the Remote bucket', () => {
  assert.deepEqual(getLocationCountries('Worldwide'), [REMOTE_COUNTRY_CODE])
  assert.deepEqual(getLocationCountries('Remote'), [REMOTE_COUNTRY_CODE])
  assert.deepEqual(getLocationCountries('Remote job'), [REMOTE_COUNTRY_CODE])
  assert.deepEqual(getLocationCountries('Homeoffice'), [REMOTE_COUNTRY_CODE])
})

test('an empty location is Unspecified unless the source says the job is remote', () => {
  assert.deepEqual(getLocationCountries(null), [UNSPECIFIED_COUNTRY_CODE])
  assert.deepEqual(getLocationCountries(''), [UNSPECIFIED_COUNTRY_CODE])
  assert.deepEqual(getLocationCountries('   '), [UNSPECIFIED_COUNTRY_CODE])
  assert.deepEqual(getLocationCountries(null, true), [REMOTE_COUNTRY_CODE])
})

test('locations with no readable country are Unspecified', () => {
  assert.deepEqual(getLocationCountries('Hybrid'), [UNSPECIFIED_COUNTRY_CODE])
  assert.deepEqual(getLocationCountries('EMEA'), [UNSPECIFIED_COUNTRY_CODE])
  assert.deepEqual(getLocationCountries('Latin America'), [UNSPECIFIED_COUNTRY_CODE])
  assert.deepEqual(getLocationCountries('Quadriga Media Berlin GmbH'), [UNSPECIFIED_COUNTRY_CODE])
})

test('a US state abbreviation is not read as a country', () => {
  assert.deepEqual(getLocationCountries('San Francisco, CA'), [UNSPECIFIED_COUNTRY_CODE])
  assert.deepEqual(getLocationCountries('CA'), ['CA'])
})

test('country names, aliases and other languages map to one code', () => {
  assert.deepEqual(getLocationCountries('US Only'), ['US'])
  assert.deepEqual(getLocationCountries('UK Only'), ['GB'])
  assert.deepEqual(getLocationCountries('München, Bayern, Deutschland'), ['DE'])
  assert.deepEqual(getLocationCountries('Zürich, Zürich, Schweiz'), ['CH'])
  assert.deepEqual(getLocationCountries('The Netherlands'), ['NL'])
  assert.deepEqual(getLocationCountries('All France (remote)'), ['FR'])
  assert.deepEqual(getLocationCountries('Remote in Deutschland'), ['DE'])
  assert.deepEqual(getLocationCountries('DE-Berlin'), ['DE'])
  assert.deepEqual(getLocationCountries('Germany - Munich'), ['DE'])
})

test('known cities on their own map to their country', () => {
  assert.deepEqual(getLocationCountries('Berlin'), ['DE'])
  assert.deepEqual(getLocationCountries('London'), ['GB'])
  assert.deepEqual(getLocationCountries('Munich Office'), ['DE'])
  assert.deepEqual(getLocationCountries('Hinwil Switzerland'), ['CH'])
  assert.deepEqual(getLocationCountries('München (81671)'), ['DE'])
})

test('a job open in several countries lists each once', () => {
  assert.deepEqual(getLocationCountries('United States, Canada, Spain, Czech Republic'), ['US', 'CA', 'ES', 'CZ'])
  assert.deepEqual(getLocationCountries('Berlin, Berlin; Hamburg, Hamburg; München, Bavaria'), ['DE'])
  assert.deepEqual(getLocationCountries('Sydney, New South Wales, Australia'), ['AU'])
})

test('labels name the country or the bucket', () => {
  assert.equal(getCountryLabel('PH'), 'Philippines')
  assert.equal(getCountryLabel(REMOTE_COUNTRY_CODE), 'Remote')
  assert.equal(getCountryLabel(UNSPECIFIED_COUNTRY_CODE), 'Unspecified')
})

test('options list the Philippines first and the buckets last', () => {
  const options = [
    { code: UNSPECIFIED_COUNTRY_CODE, label: 'Unspecified', count: 900 },
    { code: 'DE', label: 'Germany', count: 1000 },
    { code: REMOTE_COUNTRY_CODE, label: 'Remote', count: 100 },
    { code: 'PH', label: 'Philippines', count: 800 },
    { code: 'GB', label: 'United Kingdom', count: 200 }
  ]
  assert.deepEqual(
    options.sort(compareCountryOptions).map((option) => option.code),
    ['PH', 'DE', 'GB', REMOTE_COUNTRY_CODE, UNSPECIFIED_COUNTRY_CODE]
  )
})
