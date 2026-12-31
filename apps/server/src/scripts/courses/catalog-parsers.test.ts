import assert from 'node:assert/strict'
import { test } from 'node:test'
import { displayProvider } from '../../lib/course-match'
import { parseFreeProgrammingBooks } from './free-programming-books'
import { pickEvenly } from './ingest-courses-service'
import { parseMicrosoftLearnCatalog } from './microsoft-learn'
import { parseOpenTextbookLibraryPage } from './open-textbook-library'
import { parseOpenStaxBooks } from './openstax'
import { cleanCourseUrl } from './text'

test('Microsoft Learn paths, courses and modules become courses with a clean https link', () => {
  const courses = parseMicrosoftLearnCatalog({
    learningPaths: [
      {
        uid: 'learn.fsharp',
        title: 'Take your first steps with F#',
        summary: '<p>F# is <b>fun</b>.</p>',
        url: 'https://learn.microsoft.com/en-us/training/paths/fsharp/?WT.mc_id=api_CatalogApi',
        icon_url: 'https://learn.microsoft.com/en-us/training/achievements/fsharp.svg',
        last_modified: '2026-10-28T17:12:00+00:00'
      },
      { uid: 'no-link', title: 'Missing url' },
      { uid: 'insecure', title: 'Plain http', url: 'http://example.com/course' }
    ],
    courses: [{ uid: 'course.gh-200', title: 'GitHub Actions', url: 'https://learn.microsoft.com/en-us/training/courses/gh-200/' }],
    modules: [{ uid: 'module.azure-ml', title: 'Azure ML', url: 'https://learn.microsoft.com/en-us/training/modules/azure-ml/' }]
  })
  assert.deepEqual(
    courses.map((course) => [course.externalId, course.url, course.description]),
    [
      ['learn.fsharp', 'https://learn.microsoft.com/en-us/training/paths/fsharp/', 'F# is fun.'],
      ['course.gh-200', 'https://learn.microsoft.com/en-us/training/courses/gh-200/', null],
      ['module.azure-ml', 'https://learn.microsoft.com/en-us/training/modules/azure-ml/', null]
    ]
  )
  assert.equal(courses[0].thumbnail, 'https://learn.microsoft.com/en-us/training/achievements/fsharp.svg')
  assert.equal(courses[1].thumbnail, null)
})

test('free-programming-books entries keep their topic headings and skip the platform list', () => {
  const courses = parseFreeProgrammingBooks(
    [
      '### Index',
      '* [Android](#android)',
      '### 0 - MOOC',
      '* [Coursera](https://www.coursera.org)',
      '### Databases',
      '#### SQL',
      '* [CS 186 - Database Systems](https://www.youtube.com/playlist?list=abc) - UC Berkeley',
      '* [Duplicate](https://www.youtube.com/playlist?list=abc)',
      '* [Insecure](http://example.com/sql)',
      '### Android',
      '* [Android Basics](https://developer.android.com/courses/android-basics-compose/course)'
    ].join('\n')
  )
  assert.deepEqual(
    courses.map((course) => [course.title, course.description]),
    [
      ['CS 186 - Database Systems', 'Databases / SQL. UC Berkeley'],
      ['Android Basics', 'Android']
    ]
  )
})

test('OpenStax keeps live English books with their subjects', () => {
  const courses = parseOpenStaxBooks({
    items: [
      {
        id: 1,
        title: 'Principles of Accounting',
        book_state: 'live',
        description: '<p>Covers accounting.</p>',
        book_subjects: [{ subject_name: 'Business' }],
        cover_url: 'https://assets.openstax.org/accounting.svg',
        meta: { locale: 'en', html_url: 'https://openstax.org/details/books/principles-financial-accounting' }
      },
      { id: 2, title: 'Retired', book_state: 'retired', meta: { locale: 'en', html_url: 'https://openstax.org/x' } },
      { id: 3, title: 'Cálculo', book_state: 'live', meta: { locale: 'es', html_url: 'https://openstax.org/y' } }
    ]
  })
  assert.equal(courses.length, 1)
  assert.equal(courses[0].title, 'Principles of Accounting (free textbook)')
  assert.equal(courses[0].description, 'Business. Covers accounting.')
  assert.equal(courses[0].thumbnail, 'https://assets.openstax.org/accounting.svg')
})

test('Open Textbook Library pages give English books and the page count', () => {
  const page = parseOpenTextbookLibraryPage({
    data: [
      {
        id: 4,
        title: 'Accounting in the Finance World',
        url: 'https://open.umn.edu/opentextbooks/textbooks/financial-accounting',
        language: 'eng',
        description: 'For a Financial Accounting course.',
        subjects: [{ name: 'Accounting' }, { name: 'Business' }],
        updated_at: '2026-05-18T02:10:00.000-05:00'
      },
      { id: 5, title: 'Otro libro', url: 'https://open.umn.edu/opentextbooks/textbooks/otro', language: 'spa' }
    ],
    links: { total_pages: 207 }
  })
  assert.equal(page.totalPages, 207)
  assert.deepEqual(
    page.courses.map((course) => [course.externalId, course.description]),
    [['4', 'Accounting, Business. For a Financial Accounting course.']]
  )
})

test('cleanCourseUrl rejects anything that is not https and drops tracking parameters', () => {
  assert.equal(cleanCourseUrl('javascript:alert(1)'), null)
  assert.equal(cleanCourseUrl('not a url'), null)
  assert.equal(cleanCourseUrl('https://example.com/c?utm_source=x&id=2'), 'https://example.com/c?id=2')
})

test('free-programming-books courses are labelled with the site that hosts them', () => {
  assert.equal(displayProvider('free-programming-books', 'https://www.youtube.com/playlist?list=abc'), 'youtube.com')
  assert.equal(displayProvider('OpenStax', 'https://openstax.org/details/books/x'), 'OpenStax')
})

test('pickEvenly spreads a capped share across the whole list', () => {
  assert.deepEqual(pickEvenly([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 3), [0, 3, 6])
  assert.deepEqual(pickEvenly([1, 2], 5), [1, 2])
  assert.deepEqual(pickEvenly([1, 2], 0), [])
})

test('an Open Textbook Library page without a page count is an error, not the last page', () => {
  assert.throws(() => parseOpenTextbookLibraryPage({ data: [], links: {} }))
})
