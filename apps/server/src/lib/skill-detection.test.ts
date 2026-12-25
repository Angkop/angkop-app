import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createSkillDetector, detectSkillsFromTaxonomy } from './skill-detection'

const NAMES = ['React', 'Node.js', 'C++', 'project management', 'SQL', 'Go', 'CI/CD', 'web programming']

test('finds single words, phrases and names with punctuation, in the order given', () => {
  const text = 'We use react and Node.js daily. Strong Project  Management, some CI/CD.'
  assert.deepEqual(detectSkillsFromTaxonomy(text, NAMES), ['React', 'Node.js', 'project management', 'CI/CD'])
})

test('a name ending in a symbol is never found, the same as before (\\b cannot follow "+")', () => {
  assert.deepEqual(detectSkillsFromTaxonomy('Strong C++ skills', ['C++']), [])
})

test('matches whole words only', () => {
  const detect = createSkillDetector(NAMES)
  assert.deepEqual(detect('Reactive systems, NoSQL stores, a good team'), [])
  assert.deepEqual(detect('Go, SQL'), ['SQL', 'Go'])
})

test('agrees with a plain whole-word regex on word-only names', () => {
  const names = ['data analysis', 'excel', 'english', 'sales']
  const text = 'Excel-based data analysis; fluent English; wholesales'
  const expected = names.filter((name) => new RegExp(`\\b${name}\\b`, 'i').test(text))
  assert.deepEqual(detectSkillsFromTaxonomy(text, names), expected)
})

test('words of a phrase may be joined by punctuation as well as spaces', () => {
  assert.deepEqual(detectSkillsFromTaxonomy('a customer-service mindset', ['customer service']), ['customer service'])
})
