import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createTranslator, IntlError, IntlErrorCode, type MarkupTranslationValues } from 'next-intl'
import { ENGLISH_MESSAGES } from '@/messages/en'
import { FILIPINO_MESSAGES } from '@/messages/fil'
import { LOCALES } from './config'
import { getIntlMessageFallback, handleIntlError } from './error-handling'
import { findMissingKeys, getMessagesForLocale, mergeMessageTrees } from './messages'
import type { MessageTree } from './types'

const PLACEHOLDER_PATTERN = /\{(\w+)[,}]|<(\w+)>/g

function collectLeaves(tree: MessageTree, prefix = ''): Map<string, string> {
  const leaves = new Map<string, string>()
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'string') leaves.set(path, value)
    else if (value) for (const [childPath, childValue] of collectLeaves(value, path)) leaves.set(childPath, childValue)
  }
  return leaves
}

function placeholdersOf(message: string): string[] {
  const names = new Set<string>()
  for (const [, argument, tag] of message.matchAll(PLACEHOLDER_PATTERN)) names.add(argument ?? tag)
  return [...names].sort()
}

test('every English key has a Filipino translation', () => {
  assert.deepEqual(findMissingKeys(ENGLISH_MESSAGES, FILIPINO_MESSAGES), [])
})

test('the Filipino file has no keys the English file lacks', () => {
  assert.deepEqual(findMissingKeys(FILIPINO_MESSAGES, ENGLISH_MESSAGES), [])
})

test('each translation keeps the placeholders and tags of its English message', () => {
  const filipinoLeaves = collectLeaves(FILIPINO_MESSAGES)
  for (const [path, english] of collectLeaves(ENGLISH_MESSAGES)) {
    const filipino = filipinoLeaves.get(path)
    if (filipino === undefined) continue
    assert.deepEqual(placeholdersOf(filipino), placeholdersOf(english), path)
  }
})

function sampleValuesFor(message: string): MarkupTranslationValues {
  const values: MarkupTranslationValues = {}
  for (const [, argument, tag] of message.matchAll(PLACEHOLDER_PATTERN)) {
    if (argument) values[argument] = 1
    if (tag) values[tag] = (chunks) => chunks
  }
  return values
}

test('every message in every language is valid ICU and renders', () => {
  for (const locale of LOCALES) {
    for (const [path, message] of collectLeaves(getMessagesForLocale(locale))) {
      const translate = createTranslator({ locale, messages: { message }, onError: handleIntlError })
      const rendered = translate.markup('message', sampleValuesFor(message))
      assert.ok(rendered.length > 0, `${locale}: ${path}`)
    }
  }
})

test('a key missing from a translation falls back to the English message', () => {
  const english: MessageTree = { greeting: 'Hello', nested: { farewell: 'Goodbye', thanks: 'Thank you' } }
  const partialFilipino: MessageTree = { greeting: 'Kumusta', nested: { thanks: 'Salamat' } }

  const merged = mergeMessageTrees(english, partialFilipino)

  assert.deepEqual(merged, { greeting: 'Kumusta', nested: { farewell: 'Goodbye', thanks: 'Salamat' } })
  assert.deepEqual(findMissingKeys(english, merged), [])
})

test('a translation cannot replace a group of messages with a single string', () => {
  const merged = mergeMessageTrees({ nested: { farewell: 'Goodbye' } }, { nested: 'Paalam' })
  assert.deepEqual(merged, { nested: { farewell: 'Goodbye' } })
})

test('Filipino messages are served with English filling any gap', () => {
  const filipino = getMessagesForLocale('fil')
  assert.equal(filipino.nav.links.applications, FILIPINO_MESSAGES.nav?.links?.applications)
  assert.deepEqual(findMissingKeys(ENGLISH_MESSAGES, filipino), [])
  assert.equal(getMessagesForLocale('en'), ENGLISH_MESSAGES)
})

test('a missing key fails loudly outside production instead of showing the raw key', () => {
  assert.throws(
    () => handleIntlError(new IntlError(IntlErrorCode.MISSING_MESSAGE, 'nav.missingKey')),
    (error: IntlError) => error.code === IntlErrorCode.MISSING_MESSAGE
  )
  assert.doesNotThrow(() => handleIntlError(new IntlError(IntlErrorCode.FORMATTING_ERROR, 'nav.signIn')))
})

test('the fallback text for an unresolved message is never the raw key', () => {
  assert.equal(getIntlMessageFallback(), '')
})
