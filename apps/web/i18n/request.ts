import { cookies } from 'next/headers'
import { getRequestConfig } from 'next-intl/server'
import { LOCALE_COOKIE, resolveLocale } from './config'
import { getIntlMessageFallback, handleIntlError } from './error-handling'
import { FORMATS, TIME_ZONE } from './formats'
import { getMessagesForLocale } from './messages'

export default getRequestConfig(async () => {
  const cookieStore = await cookies()
  const locale = resolveLocale(cookieStore.get(LOCALE_COOKIE)?.value)

  return {
    locale,
    messages: getMessagesForLocale(locale),
    timeZone: TIME_ZONE,
    formats: FORMATS,
    onError: handleIntlError,
    getMessageFallback: getIntlMessageFallback
  }
})
