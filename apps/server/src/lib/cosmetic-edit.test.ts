import assert from 'node:assert/strict'
import { test } from 'node:test'
import { editDistance, isCosmeticEdit } from './cosmetic-edit'

const PROFILE =
  'Junior frontend developer. I build responsive web applications and enjoy collaborating ' +
  'with designers. Skills: React, TypeScript, C++. Intern at Acme Corp — maintained the ' +
  'component library for 2 years'

test('identical text is cosmetic', () => {
  assert.equal(isCosmeticEdit(PROFILE, PROFILE), true)
})

test('case, punctuation and spacing changes are cosmetic', () => {
  assert.equal(isCosmeticEdit('junior  frontend developer,', 'Junior frontend developer.'), true)
})

test('small spelling fixes are cosmetic', () => {
  const misspelled = PROFILE.replace('responsive', 'responsiv').replace('collaborating', 'colaborating')
  assert.equal(isCosmeticEdit(misspelled, PROFILE), true)
})

test('a swapped pair of letters counts as one edit', () => {
  assert.equal(editDistance('recieve', 'receive'), 1)
  assert.equal(isCosmeticEdit('I recieve feedback', 'I receive feedback'), true)
})

test('adding or removing a word is a real edit', () => {
  assert.equal(isCosmeticEdit(PROFILE, PROFILE.replace('C++', 'C++, Kubernetes')), false)
  assert.equal(isCosmeticEdit(PROFILE, PROFILE.replace('Junior ', '')), false)
})

test('short words must match exactly', () => {
  assert.equal(isCosmeticEdit('Skills: Go', 'Skills: Git'), false)
  assert.equal(isCosmeticEdit('Skills: C', 'Skills: R'), false)
})

test('C++ and C# are not the same as C', () => {
  assert.equal(isCosmeticEdit('Skills: C++', 'Skills: C'), false)
  assert.equal(isCosmeticEdit('Skills: C#', 'Skills: C++'), false)
})

test('number changes are real edits', () => {
  assert.equal(isCosmeticEdit(PROFILE, PROFILE.replace('2 years', '5 years')), false)
})

test('a short word may differ by one character, not two', () => {
  assert.equal(isCosmeticEdit('managment', 'management'), true)
  assert.equal(isCosmeticEdit('desgner', 'designer'), true)
  assert.equal(isCosmeticEdit('backend', 'frontend'), false)
})

test('more than five fixed words is a real edit', () => {
  const before = 'responsiv colaborating desgner managment enviroment devloper'
  const after = 'responsive collaborating designer management environment developer'
  assert.equal(isCosmeticEdit(before, after), false)
  assert.equal(isCosmeticEdit(before.split(' ').slice(1).join(' '), after.split(' ').slice(1).join(' ')), true)
})
