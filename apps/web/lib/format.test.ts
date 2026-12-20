import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createFormatter } from 'next-intl'
import { FORMATS, TIME_ZONE } from '@/i18n/formats'
import type { Locale } from '@/i18n/config'
import { formatMatchPercent, formatMonthYear, formatShortDate, formatWholeCurrency, formatWholeNumber } from './format'

function formatterFor(locale: Locale) {
  return createFormatter({ locale, timeZone: TIME_ZONE, formats: FORMATS })
}

const LATE_EVENING_UTC = '2026-01-31T17:30:00Z'

test('dates are read in Manila time, so a late-evening UTC time lands on the next day', () => {
  assert.equal(formatShortDate(formatterFor('en'), LATE_EVENING_UTC), 'Feb 1, 2026')
  assert.equal(formatMonthYear(formatterFor('en'), LATE_EVENING_UTC), 'Feb 2026')
})

test('dates use the selected language', () => {
  assert.equal(formatShortDate(formatterFor('fil'), LATE_EVENING_UTC), 'Peb 1, 2026')
  assert.equal(formatMonthYear(formatterFor('fil'), LATE_EVENING_UTC), 'Peb 2026')
})

test('match scores render as whole percentages without rescaling the server value', () => {
  for (const locale of ['en', 'fil'] satisfies Locale[]) {
    const formatter = formatterFor(locale)
    assert.equal(formatMatchPercent(formatter, 0.87), '87%')
    assert.equal(formatMatchPercent(formatter, 0.875), '88%')
    assert.equal(formatMatchPercent(formatter, 0), '0%')
    assert.equal(formatMatchPercent(formatter, 1), '100%')
  }
})

test('numbers and peso amounts are grouped for the selected language', () => {
  for (const locale of ['en', 'fil'] satisfies Locale[]) {
    const formatter = formatterFor(locale)
    assert.equal(formatWholeNumber(formatter, 12345.6), '12,346')
    assert.equal(formatWholeCurrency(formatter, 50000, 'PHP'), '₱50,000')
  }
})
