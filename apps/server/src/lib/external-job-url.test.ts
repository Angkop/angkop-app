import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseExternalJobUrl } from './external-job-url'

const UUID = '1be73eed-0f0f-444d-a465-d62dbe19a7d5'

test('job pages on supported sites map to the ids the ingest stores', () => {
  const cases: Array<[string, string]> = [
    ['https://job-boards.greenhouse.io/3cloud/jobs/8936055002?gh_jid=8936055002', 'angkop-greenhouse-3cloud_8936055002'],
    ['https://boards.greenhouse.io/3cloud/jobs/8936055002', 'angkop-greenhouse-3cloud_8936055002'],
    [`https://jobs.lever.co/lalamove/${UUID}/apply`, `angkop-lever-lalamove_${UUID}`],
    [`https://jobs.lever.co/1840%26Company/${UUID}`, `angkop-lever-1840-company_${UUID}`],
    [`https://jobs.ashbyhq.com/EYT/${UUID}/application`, `angkop-ashby-eyt_${UUID}`],
    ['https://apply.workable.com/angkas/j/E33177DA01/', 'angkop-workable-angkas_E33177DA01']
  ]
  for (const [url, id] of cases) assert.equal(parseExternalJobUrl(url)?.id, id)
})

test('anything else is not a supported job page', () => {
  const urls = [
    'https://jobs.lever.co/lalamove',
    'https://apply.workable.com/angkas/',
    `https://jobs.lever.co.example.com/lalamove/${UUID}`,
    `http://jobs.lever.co/lalamove/${UUID}`,
    `https://jobs.lever.co/%E0%A4%A/${UUID}`,
    'https://www.linkedin.com/jobs/view/123',
    'not a url',
    ''
  ]
  for (const url of urls) assert.equal(parseExternalJobUrl(url), null, url)
})
