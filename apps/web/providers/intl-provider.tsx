'use client'

import type { ReactNode } from 'react'
import { NextIntlClientProvider, type Messages } from 'next-intl'
import type { Locale } from '@/i18n/config'
import { getIntlMessageFallback, handleIntlError } from '@/i18n/error-handling'
import { FORMATS, TIME_ZONE } from '@/i18n/formats'

export function IntlProvider({
  locale,
  messages,
  children
}: {
  locale: Locale
  messages: Messages
  children: ReactNode
}) {
  return (
    <NextIntlClientProvider
      locale={locale}
      messages={messages}
      timeZone={TIME_ZONE}
      formats={FORMATS}
      onError={handleIntlError}
      getMessageFallback={getIntlMessageFallback}
    >
      {children}
    </NextIntlClientProvider>
  )
}
