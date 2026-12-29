import 'dotenv/config'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PrismaClient } from '@prisma/client'
import { LISTED_PLATFORM } from '../src/lib/job-platforms'
import { logger } from '../src/lib/logger'

const prisma = new PrismaClient()
const SEED_DIR = join(__dirname, '../../../seed')
// Shown as the listing's source. /listings only serves jobs that have one.
const SEED_SOURCE_NAME = 'Angkop demo'
const ML_SERVICE_URL = process.env.ML_SERVICE_URL ?? 'http://localhost:8000'

type SeedJob = {
  id: string
  platformJobId: string
  platform: string
  title: string
  company: string
  description: string
  requiredSkills: string[]
  url: string
}

function readSeedFile<T>(fileName: string): T {
  return JSON.parse(readFileSync(join(SEED_DIR, fileName), 'utf-8')) as T
}

async function embed(text: string): Promise<number[]> {
  const response = await fetch(`${ML_SERVICE_URL}/embed`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text })
  })
  if (!response.ok) {
    throw new Error(
      `Failed to embed text via ${ML_SERVICE_URL}/embed (status ${response.status}). ` +
        'Is the ML service running? See ml/README for setup.'
    )
  }
  const data = (await response.json()) as { embedding: number[] }
  return data.embedding
}

async function main() {
  const jobs = readSeedFile<SeedJob[]>('jobs.json')

  logger.info(`Seeding ${jobs.length} jobs`)

  for (const job of jobs) {
    const embedding = await embed(`${job.title}. ${job.description}`)
    const fields = {
      platformJobId: job.platformJobId,
      platform: LISTED_PLATFORM,
      title: job.title,
      company: job.company,
      description: job.description,
      requiredSkills: job.requiredSkills,
      url: job.url,
      sourceName: SEED_SOURCE_NAME,
      sourceUrl: job.url,
      embedding,
      deleted: false
    }
    await prisma.$transaction([
      prisma.job.upsert({ where: { id: job.id }, update: fields, create: { id: job.id, ...fields } }),
      prisma.jobDescriptionSection.upsert({
        where: { jobId_order: { jobId: job.id, order: 0 } },
        update: { heading: null, items: [job.description], deleted: false },
        create: { jobId: job.id, order: 0, heading: null, items: [job.description] }
      })
    ])
  }

  logger.info('Seed complete')
}

main()
  .catch((error) => {
    logger.error({ error }, 'Seed failed')
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
