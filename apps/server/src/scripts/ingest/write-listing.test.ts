import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { PrismaClient } from '@prisma/client'
import { EXTERNAL_PLATFORM, LISTED_PLATFORM, type JobPlatform } from '../../lib/job-platforms'
import { buildListing } from './sources/ats'
import { writeListing } from './write-listing'

const listing = buildListing(
  { ats: 'lever', sourceName: 'Lever' },
  { name: 'Acme', slug: 'acme' },
  {
    jobId: 'abc',
    title: 'Web Developer',
    url: 'https://jobs.lever.co/acme/abc',
    locations: ['Berlin'],
    descriptionHtml: '<p>Build web features with React for our customers.</p>',
    workSetup: null,
    employmentType: null
  },
  'Berlin'
)

type JobUpsert = { where: unknown; update: Record<string, unknown>; create: Record<string, unknown> }

async function captureUpsert(platform: JobPlatform, url: string): Promise<JobUpsert> {
  assert.ok(listing)
  const upserts: JobUpsert[] = []
  const prisma = {
    job: { upsert: (args: JobUpsert) => upserts.push(args) },
    jobDescriptionSection: { upsert: () => null, updateMany: () => null },
    $transaction: async () => []
  } as unknown as PrismaClient
  await writeListing({ prisma, embed: async () => ({ embedding: [1] }) }, listing, ['React'], { platform, url })
  return upserts[0]
}

test('a job saved from an external site is stored as external', async () => {
  const { create } = await captureUpsert(EXTERNAL_PLATFORM, 'https://jobs.lever.co/acme/abc')
  assert.equal(create.id, 'angkop-lever-acme_abc')
  assert.equal(create.platform, 'external')
  assert.equal(create.url, 'https://jobs.lever.co/acme/abc')
  assert.deepEqual(create.requiredSkills, ['React'])
})

test('the ingest takes over the same row and lists it', async () => {
  const { where, update } = await captureUpsert(LISTED_PLATFORM, 'http://web/listings/angkop-lever-acme_abc')
  assert.deepEqual(where, { id: 'angkop-lever-acme_abc' })
  assert.equal(update.platform, 'angkop')
  assert.equal(update.url, 'http://web/listings/angkop-lever-acme_abc')
})
