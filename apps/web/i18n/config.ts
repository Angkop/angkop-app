export const LOCALES = ['en', 'fil'] as const

export type Locale = (typeof LOCALES)[number]

export const DEFAULT_LOCALE: Locale = 'en'

export const LOCALE_COOKIE = 'ANGKOP_LOCALE'

export const LOCALE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365

export const RIGHT_TO_LEFT_LOCALES: readonly Locale[] = []

export function isLocale(value: string | undefined): value is Locale {
  return LOCALES.some((locale) => locale === value)
}

export function resolveLocale(value: string | undefined): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE
}

export function getTextDirection(locale: Locale): 'ltr' | 'rtl' {
  return RIGHT_TO_LEFT_LOCALES.includes(locale) ? 'rtl' : 'ltr'
}
