import { IntlErrorCode, type IntlError } from 'next-intl'

const IS_PRODUCTION = process.env.NODE_ENV === 'production'

const LOUD_ERROR_CODES: ReadonlySet<IntlErrorCode> = new Set([
  IntlErrorCode.MISSING_MESSAGE,
  IntlErrorCode.INVALID_KEY,
  IntlErrorCode.INSUFFICIENT_PATH
])

export function handleIntlError(error: IntlError) {
  if (!IS_PRODUCTION && LOUD_ERROR_CODES.has(error.code)) throw error
}

export function getIntlMessageFallback() {
  return ''
}
