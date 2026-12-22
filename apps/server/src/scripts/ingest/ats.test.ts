import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isPhilippineLocation } from './ph-location'
import {
  atsIdPrefix,
  employmentTypeFromText,
  filterToCoveredIds,
  mergeDuplicatePostings,
  toListing,
  type AtsPosting
} from './sources/ats'
import { parseAshbyBoard } from './sources/ashby'
import { parseBambooHrBoard, parseBambooHrDetail } from './sources/bamboohr'
import { parseGreenhouseBoard } from './sources/greenhouse'
import { parseLeverBoard } from './sources/lever'
import { parseManatalPage } from './sources/manatal'
import { parsePinpointBoard } from './sources/pinpoint'
import { parseRecruiteeBoard } from './sources/recruitee'
import { parseRipplingBoard, parseRipplingDetail } from './sources/rippling'
import { parseTeamtailorPage } from './sources/teamtailor'
import { parseWorkableBoard } from './sources/workable'

const DESCRIPTION_HTML =
  '<p>Join our team in Manila.</p><h3>Responsibilities</h3><ul><li>Build web features</li><li>Review code</li></ul>'

function posting(overrides: Partial<AtsPosting> = {}): AtsPosting {
  return {
    jobId: '123',
    title: 'Junior Software Engineer',
    url: 'https://jobs.example.com/123',
    locations: ['Taguig, Philippines'],
    descriptionHtml: DESCRIPTION_HTML,
    workSetup: null,
    employmentType: null,
    ...overrides
  }
}

const CONFIG = { ats: 'lever', sourceName: 'Lever' }
const COMPANY = { name: 'Acme PH', slug: 'acme' }

test('Philippine locations are kept and look-alikes elsewhere are not', () => {
  for (const location of ['Taguig, Philippines', 'PH - Manila', 'Makati City', 'Cabuyao, Laguna, Philippines', 'PH']) {
    assert.equal(isPhilippineLocation(location), true, location)
  }
  for (const location of [
    'Memphis, TN',
    'Santa Rosa, CA',
    'Laguna Hills, California',
    'Gurugram, Delhi NCR',
    'Thành phố Hồ Chí Minh',
    'Singapore, Singapore'
  ]) {
    assert.equal(isPhilippineLocation(location), false, location)
  }
})

test('id prefixes are URL-safe and one company never covers another', () => {
  assert.equal(atsIdPrefix('lever', '1840&Company'), 'angkop-lever-1840-company_')
  const ids = ['angkop-lever-foo_1', 'angkop-lever-foo-bar_2', 'angkop-lever-baz_3']
  assert.deepEqual(filterToCoveredIds(ids, [atsIdPrefix('lever', 'foo')]), ['angkop-lever-foo_1'])
})

test('a posting becomes a listing only when it is in the Philippines and has a description', () => {
  const listing = toListing(CONFIG, COMPANY, posting())
  assert.ok(listing)
  assert.equal(listing.id, 'angkop-lever-acme_123')
  assert.equal(listing.company, 'Acme PH')
  assert.equal(listing.location, 'Taguig, Philippines')
  assert.ok(listing.description.includes('Build web features'))

  assert.equal(toListing(CONFIG, COMPANY, posting({ locations: ['Singapore, Singapore'] })), null)
  assert.equal(toListing(CONFIG, COMPANY, posting({ descriptionHtml: '' })), null)
})

test('a bare country code keeps the job but shows a readable location', () => {
  const listing = toListing(CONFIG, COMPANY, posting({ locations: ['Remote', 'PH'] }))
  assert.equal(listing?.location, 'Philippines')
})

test('Greenhouse: escaped content is decoded and office locations count', () => {
  const postings = parseGreenhouseBoard({
    jobs: [
      {
        id: 8233825003,
        title: 'Data Analyst',
        absolute_url: 'https://job-boards.greenhouse.io/acme/jobs/8233825003',
        location: { name: 'Remote' },
        offices: [{ name: 'Manila', location: 'Manila, Metro Manila, Philippines' }],
        content: '&lt;p&gt;Analyse &amp;amp; report&lt;/p&gt;'
      },
      { id: 1, title: 'No content', absolute_url: 'https://x.test/1', location: { name: 'Manila' } }
    ]
  })
  assert.ok(postings)
  assert.equal(postings.length, 1)
  assert.equal(postings[0].jobId, '8233825003')
  assert.equal(postings[0].descriptionHtml, '<p>Analyse &amp; report</p>')
  assert.deepEqual(postings[0].locations, ['Remote', 'Manila, Metro Manila, Philippines', 'Manila'])
  assert.equal(parseGreenhouseBoard({ error: 'not found' }), null)
})

test('Lever: lists are joined into the description and structured fields are mapped', () => {
  const postings = parseLeverBoard([
    {
      id: 'b2c3',
      text: 'Admin Intern',
      hostedUrl: 'https://jobs.lever.co/acme/b2c3',
      country: 'PH',
      workplaceType: 'hybrid',
      categories: { commitment: 'Permanent, Full-time', allLocations: ['Taguig, Philippines'], location: 'Taguig, Philippines' },
      description: '<p>Intro</p>',
      lists: [{ text: 'Requirements', content: '<li>Fresh graduate</li>' }],
      additional: '<p>Apply now</p>'
    }
  ])
  assert.ok(postings)
  assert.deepEqual(postings[0].locations, ['Taguig, Philippines', 'PH'])
  assert.equal(postings[0].descriptionHtml, '<p>Intro</p><h3>Requirements</h3><ul><li>Fresh graduate</li></ul><p>Apply now</p>')
  assert.equal(postings[0].workSetup, 'HYBRID')
  assert.equal(postings[0].employmentType, 'FULL_TIME')
  assert.equal(parseLeverBoard({ jobs: [] }), null)
})

test('Ashby: unlisted jobs are skipped and the address country counts as a location', () => {
  const postings = parseAshbyBoard({
    jobs: [
      {
        id: 'a1',
        title: 'Support Associate',
        jobUrl: 'https://jobs.ashbyhq.com/acme/a1',
        location: 'Remote',
        address: { postalAddress: { addressCountry: 'Philippines' } },
        secondaryLocations: [],
        isListed: true,
        isRemote: true,
        workplaceType: null,
        employmentType: 'Intern',
        descriptionHtml: '<p>Help customers</p>'
      },
      { id: 'a2', title: 'Hidden', jobUrl: 'https://x.test/a2', location: 'Manila', isListed: false, descriptionHtml: '<p>x</p>' }
    ]
  })
  assert.ok(postings)
  assert.equal(postings.length, 1)
  assert.deepEqual(postings[0].locations, ['Remote', 'Philippines'])
  assert.equal(postings[0].workSetup, 'REMOTE')
  assert.equal(postings[0].employmentType, 'INTERNSHIP')
})

test('free-text employment labels map to the enum', () => {
  assert.equal(employmentTypeFromText('Permanent, Full-time'), 'FULL_TIME')
  assert.equal(employmentTypeFromText('full_time'), 'FULL_TIME')
  assert.equal(employmentTypeFromText('Contractor'), 'CONTRACT')
  assert.equal(employmentTypeFromText('Probationary'), null)
})

test('Workable: locations, remote flag and employment type', () => {
  const postings = parseWorkableBoard({
    jobs: [
      {
        shortcode: 'BF83D0FD8D',
        title: 'Admin Associate',
        url: 'https://apply.workable.com/j/BF83D0FD8D',
        telecommuting: true,
        employment_type: 'Contract',
        city: 'Lipa City',
        state: 'Batangas',
        country: 'Philippines',
        locations: [{ city: 'Lipa City', region: 'Batangas', country: 'Philippines', hidden: false }],
        description: '<p>Keep records</p>'
      }
    ]
  })
  assert.ok(postings)
  assert.deepEqual(postings[0].locations, ['Lipa City, Batangas, Philippines'])
  assert.equal(postings[0].workSetup, 'REMOTE')
  assert.equal(postings[0].employmentType, 'CONTRACT')
})

test('Manatal: job URL is built from the slug and paging follows `next`', () => {
  const page = parseManatalPage('jollibee-foods-corporation', {
    next: 'https://www.careers-page.com/api/v1.0/c/jollibee-foods-corporation/jobs/?page=2',
    results: [
      { hash: 'L773Y493', position_name: 'Management Trainee', city: 'Caloocan', state: 'Metro Manila', country: 'Philippines', description: '<p>Train</p>' }
    ]
  })
  assert.ok(page)
  assert.equal(page.hasMore, true)
  assert.equal(page.postings[0].url, 'https://www.careers-page.com/jollibee-foods-corporation/job/L773Y493')
  assert.deepEqual(page.postings[0].locations, ['Caloocan, Metro Manila, Philippines'])
  assert.equal(parseManatalPage('x', { results: [] })?.hasMore, false)
})

test('Recruitee: every location of a multi-country offer counts', () => {
  const postings = parseRecruiteeBoard({
    offers: [
      {
        id: 2871627,
        title: 'SAP Consultant',
        careers_url: 'https://cbsapac.recruitee.com/o/sap-consultant',
        location: 'Kuala Lumpur, Malaysia',
        locations: [{ city: 'Manila', state: 'National Capital Region', country: 'Philippines' }],
        hybrid: true,
        employment_type_code: 'fulltime_permanent',
        description: '<p>About</p>',
        requirements: '<ul><li>SAP</li></ul>'
      }
    ]
  })
  assert.ok(postings)
  assert.deepEqual(postings[0].locations, ['Kuala Lumpur, Malaysia', 'Manila, National Capital Region, Philippines'])
  assert.equal(postings[0].descriptionHtml, '<p>About</p><ul><li>SAP</li></ul>')
  assert.equal(postings[0].workSetup, 'HYBRID')
  assert.equal(postings[0].employmentType, 'FULL_TIME')
})

test('Teamtailor: RSS items are read and their escaped description is decoded', () => {
  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:tt="https://teamtailor.com/locations"><channel>
  <item>
    <title>Customer Support</title>
    <description>&lt;p&gt;Help &amp;amp; support&lt;/p&gt;</description>
    <link>https://acme.teamtailor.com/jobs/1-customer-support</link>
    <remoteStatus>fully</remoteStatus>
    <guid>abc-123</guid>
    <tt:locations><tt:location><tt:name>Makati</tt:name><tt:city>Makati</tt:city><tt:country>Philippines</tt:country></tt:location></tt:locations>
  </item>
</channel></rss>`
  const page = parseTeamtailorPage(rss)
  assert.ok(page)
  assert.equal(page.hasMore, false)
  assert.equal(page.postings[0].jobId, 'abc-123')
  assert.deepEqual(page.postings[0].locations, ['Makati, Philippines'])
  assert.equal(page.postings[0].descriptionHtml, '<p>Help &amp; support</p>')
  assert.equal(page.postings[0].workSetup, 'REMOTE')
  assert.equal(parseTeamtailorPage('<html>blocked</html>'), null)
})

test('Pinpoint: headed blocks are joined into one description', () => {
  const postings = parsePinpointBoard({
    data: [
      {
        id: '370824',
        title: 'Recruiter',
        url: 'https://spiralyze.pinpointhq.com/en/postings/1',
        location: { name: 'Remote Philippines (Manila)', city: 'Manila', province: 'Metro Manila' },
        workplace_type: 'remote',
        employment_type: 'full_time',
        description: '<p>Intro</p>',
        key_responsibilities_header: 'Responsibilities',
        key_responsibilities: '<ul><li>Source</li></ul>'
      }
    ]
  })
  assert.ok(postings)
  assert.equal(postings[0].descriptionHtml, '<p>Intro</p><h3>Responsibilities</h3><ul><li>Source</li></ul>')
  assert.equal(postings[0].workSetup, 'REMOTE')
  assert.equal(postings[0].employmentType, 'FULL_TIME')
})

test('BambooHR and Rippling: lists have no description and the detail supplies it', () => {
  const bamboo = parseBambooHrBoard('kumu', {
    result: [{ id: '336', jobOpeningName: 'BD Associate', location: { city: 'Makati', state: 'Metro Manila' }, atsLocation: {} }]
  })
  assert.ok(bamboo)
  assert.equal(bamboo[0].url, 'https://kumu.bamboohr.com/careers/336')
  assert.deepEqual(bamboo[0].locations, ['Makati, Metro Manila'])
  assert.equal(bamboo[0].descriptionHtml, '')
  assert.equal(parseBambooHrDetail({ result: { jobOpening: { description: '<p>Grow</p>' } } }), '<p>Grow</p>')

  const rippling = parseRipplingBoard([
    { uuid: 'u1', name: 'Recruiter', url: 'https://ats.rippling.com/x/jobs/u1', workLocation: { label: 'Manila, Philippines' } }
  ])
  assert.ok(rippling)
  assert.deepEqual(rippling[0].locations, ['Manila, Philippines'])
  assert.equal(parseRipplingDetail({ description: { role: '<p>Role</p>', company: '<p>Co</p>' } }), '<p>Role</p><p>Co</p>')
})

test('a job listed once per location is merged into one posting with every location', () => {
  const merged = mergeDuplicatePostings([
    posting({ jobId: 'A1', locations: ['Kuala Lumpur, Malaysia'] }),
    posting({ jobId: 'A1', locations: ['Manila, Philippines'] }),
    posting({ jobId: 'B2' })
  ])
  assert.equal(merged.length, 2)
  assert.deepEqual(merged[0].locations, ['Kuala Lumpur, Malaysia', 'Manila, Philippines'])
})
