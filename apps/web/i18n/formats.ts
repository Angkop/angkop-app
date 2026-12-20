import type { Formats } from 'next-intl'
import { MANILA_TIMEZONE } from '@/constants/date'

export const TIME_ZONE = MANILA_TIMEZONE

export const FORMATS = {
  dateTime: {
    short: { month: 'short', day: 'numeric', year: 'numeric' },
    monthYear: { month: 'short', year: 'numeric' }
  },
  number: {
    percent: { style: 'percent', maximumFractionDigits: 0 },
    wholeCurrency: { style: 'currency', maximumFractionDigits: 0 }
  }
} satisfies Formats
