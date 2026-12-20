import type { Messages } from 'next-intl'
import { ENGLISH_MESSAGES } from '@/messages/en'
import { FILIPINO_MESSAGES } from '@/messages/fil'
import { DEFAULT_LOCALE, type Locale } from './config'
import type { MessageTree } from './types'

export function mergeMessageTrees(base: MessageTree, override: MessageTree): MessageTree {
  const merged: MessageTree = { ...base }
  for (const [key, overrideValue] of Object.entries(override)) {
    const baseValue = base[key]
    if (overrideValue === undefined) continue
    if (typeof overrideValue === 'string') {
      if (baseValue === undefined || typeof baseValue === 'string') merged[key] = overrideValue
      continue
    }
    if (baseValue !== undefined && typeof baseValue !== 'string') {
      merged[key] = mergeMessageTrees(baseValue, overrideValue)
    }
  }
  return merged
}

export function findMissingKeys(reference: MessageTree, candidate: MessageTree, prefix = ''): string[] {
  const missing: string[] = []
  for (const [key, referenceValue] of Object.entries(reference)) {
    const path = prefix ? `${prefix}.${key}` : key
    const candidateValue = candidate[key]
    if (referenceValue === undefined) continue
    if (typeof referenceValue === 'string') {
      if (typeof candidateValue !== 'string') missing.push(path)
      continue
    }
    if (candidateValue === undefined || typeof candidateValue === 'string') {
      missing.push(path)
      continue
    }
    missing.push(...findMissingKeys(referenceValue, candidateValue, path))
  }
  return missing
}

function hasEveryEnglishKey(messages: MessageTree): messages is Messages {
  return findMissingKeys(ENGLISH_MESSAGES, messages).length === 0
}

const MESSAGES_BY_LOCALE = new Map<Locale, Messages>()

export function getMessagesForLocale(locale: Locale): Messages {
  const cached = MESSAGES_BY_LOCALE.get(locale)
  if (cached) return cached

  const merged = locale === DEFAULT_LOCALE ? ENGLISH_MESSAGES : mergeMessageTrees(ENGLISH_MESSAGES, FILIPINO_MESSAGES)
  if (!hasEveryEnglishKey(merged)) return ENGLISH_MESSAGES

  MESSAGES_BY_LOCALE.set(locale, merged)
  return merged
}
