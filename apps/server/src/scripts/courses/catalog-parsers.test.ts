import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withSkillFallback } from '../ingest/ingest-jobs-service'
import { cleanSkillName, parseEscoPage } from '../skills/esco'
import { cleanCourseUrl, parseMicrosoftLearnCatalog } from './microsoft-learn'

test('Microsoft Learn items become courses with a clean https link and plain-text description', () => {
  const courses = parseMicrosoftLearnCatalog({
    learningPaths: [
      {
        uid: 'learn.fsharp',
        title: 'Take your first steps with F#',
        summary: '<p>F# is <b>fun</b>.</p>',
        url: 'https://learn.microsoft.com/en-us/training/paths/fsharp/?WT.mc_id=api_CatalogApi',
        last_modified: '2026-10-28T17:12:00+00:00'
      },
      { uid: 'no-link', title: 'Missing url' },
      { uid: 'insecure', title: 'Plain http', url: 'http://example.com/course' }
    ],
    courses: [
      {
        uid: 'course.gh-200',
        title: 'GitHub Actions',
        url: 'https://learn.microsoft.com/en-us/training/courses/gh-200/'
      }
    ]
  })
  assert.deepEqual(
    courses.map((course) => [course.externalId, course.url, course.description]),
    [
      ['learn.fsharp', 'https://learn.microsoft.com/en-us/training/paths/fsharp/', 'F# is fun.'],
      ['course.gh-200', 'https://learn.microsoft.com/en-us/training/courses/gh-200/', null]
    ]
  )
  assert.equal(courses[0].thumbnail, null)
})

test('cleanCourseUrl rejects anything that is not https', () => {
  assert.equal(cleanCourseUrl('javascript:alert(1)'), null)
  assert.equal(cleanCourseUrl('not a url'), null)
})

test('ESCO pages become occupations with cleaned skill names', () => {
  const page = parseEscoPage({
    total: 2942,
    _embedded: {
      results: [
        {
          uri: 'http://data.europa.eu/esco/occupation/1',
          title: 'user interface developer',
          description: { en: { literal: 'Builds interfaces.' } },
          _links: {
            hasEssentialSkill: [{ uri: 'http://data.europa.eu/esco/skill/a', title: 'web programming' }],
            hasOptionalSkill: [{ uri: 'http://data.europa.eu/esco/skill/b', title: 'Java (computer programming)' }]
          }
        },
        { title: 'no uri' }
      ]
    }
  })
  assert.equal(page.total, 2942)
  assert.equal(page.occupations.length, 1)
  assert.equal(page.occupations[0].description, 'Builds interfaces.')
  assert.deepEqual(page.occupations[0].optionalSkills, [{ uri: 'http://data.europa.eu/esco/skill/b', name: 'Java' }])
})

test('cleanSkillName only drops a trailing qualifier', () => {
  assert.equal(cleanSkillName('Python (computer programming)'), 'Python')
  assert.equal(cleanSkillName('manage staff'), 'manage staff')
  assert.equal(cleanSkillName('(only brackets)'), '(only brackets)')
})

test('withSkillFallback keeps source tags first, then detected, then occupation skills, capped', () => {
  assert.deepEqual(withSkillFallback(['React'], ['react', 'SQL'], ['web programming']), [
    'React',
    'SQL',
    'web programming'
  ])
  const many = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
  assert.deepEqual(withSkillFallback(many, ['x'], ['y']), many)
  assert.equal(withSkillFallback([], ['1', '2', '3', '4', '5'], ['6', '7', '8', '9']).length, 8)
})
