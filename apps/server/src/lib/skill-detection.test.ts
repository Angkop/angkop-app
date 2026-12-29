import assert from 'node:assert/strict'
import { test } from 'node:test'
import { detectSkillsFromTaxonomy } from './skill-detection'

const SKILLS = ['C++', 'C#', '.NET', 'Go', 'R', 'Excel', 'C', 'React', 'Java']

test('names that start or end in a symbol are found', () => {
  assert.deepEqual(detectSkillsFromTaxonomy('We use C++, C# and .NET daily.', SKILLS), ['C++', 'C#', '.NET'])
})

test('everyday words that are also skill names are not', () => {
  const text = 'Go above and beyond, excel at sales, and work with our R&D team.'
  assert.deepEqual(detectSkillsFromTaxonomy(text, SKILLS), [])
})

test('the same names count when the posting means the skill', () => {
  assert.deepEqual(detectSkillsFromTaxonomy('Skills: Python, Go, and R.', SKILLS), ['Go', 'R'])
  assert.deepEqual(detectSkillsFromTaxonomy('Proficient in Microsoft Excel', SKILLS), ['Excel'])
})

test('a name inside a longer word is ignored', () => {
  assert.deepEqual(detectSkillsFromTaxonomy('JavaScript and React', SKILLS), ['React'])
})

test('Express.js counts, company names and the verb do not', () => {
  assert.deepEqual(detectSkillsFromTaxonomy('Technologies such as Express.js and SQL', ['Express']), ['Express'])
  assert.deepEqual(detectSkillsFromTaxonomy('Clients: Abbott, American Express, VWO. Express yourself.', ['Express']), [])
})
