import type { createFormatter } from 'next-intl'

export type Formatter = ReturnType<typeof createFormatter>

export function formatShortDate(formatter: Formatter, value: string | Date) {
  return formatter.dateTime(new Date(value), 'short')
}

export function formatMonthYear(formatter: Formatter, value: string | Date) {
  return formatter.dateTime(new Date(value), 'monthYear')
}

export function formatMatchPercent(formatter: Formatter, score: number) {
  return formatter.number(score, 'percent')
}

export function formatWholeNumber(formatter: Formatter, value: number) {
  return formatter.number(value, { maximumFractionDigits: 0 })
}

export function formatWholeCurrency(formatter: Formatter, value: number, currency: string) {
  return formatter.number(value, 'wholeCurrency', { currency })
}
