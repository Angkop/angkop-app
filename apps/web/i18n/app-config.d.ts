import type { ENGLISH_MESSAGES } from '@/messages/en'
import type { Locale } from './config'
import type { FORMATS } from './formats'

declare module 'next-intl' {
  interface AppConfig {
    Locale: Locale
    Messages: typeof ENGLISH_MESSAGES
    Formats: typeof FORMATS
  }
}
