// One-off: populates Job.countries for existing rows that have countries = [] by computing
// getLocationCountries(location, workSetup === 'REMOTE') — the same logic new ingests use.
//
// Run: tsx src/scripts/backfill-job-countries.ts            (dry run — logs only, no writes)
//      DRY_RUN=false tsx src/scripts/backfill-job-countries.ts   (actually updates)
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { getLocationCountries, UNSPECIFIED_COUNTRY_CODE } from '@angkop/shared'
import { logger } from '../lib/logger'

const prisma = new PrismaClient()
const DRY_RUN = process.env.DRY_RUN !== 'false'
const BATCH_SIZE = 500
const MAX_UNSPECIFIED_SAMPLES = 20

type JobRow = {
  id: string
  location: string | null
  workSetup: string | null
  countries: string[]
}

type UnspecifiedSample = {
  location: string | null
  countries: string[]
}

function arraysEqual(first: string[], second: string[]): boolean {
  if (first.length !== second.length) return false
  const sortedFirst = [...first].sort()
  const sortedSecond = [...second].sort()
  return sortedFirst.every((code, index) => code === sortedSecond[index])
}

async function processBatch(
  jobs: JobRow[],
  countryCounts: Map<string, number>,
  unspecifiedSamples: UnspecifiedSample[]
): Promise<number> {
  const toUpdate = jobs.flatMap((job) => {
    const computed = getLocationCountries(job.location, job.workSetup === 'REMOTE')
    if (arraysEqual(computed, job.countries)) return []
    return [{ id: job.id, location: job.location, countries: computed }]
  })

  for (const { countries, location } of toUpdate) {
    for (const code of countries) countryCounts.set(code, (countryCounts.get(code) ?? 0) + 1)
    if (
      countries.length === 1 &&
      countries[0] === UNSPECIFIED_COUNTRY_CODE &&
      unspecifiedSamples.length < MAX_UNSPECIFIED_SAMPLES
    ) {
      unspecifiedSamples.push({ location, countries })
    }
  }

  if (!DRY_RUN && toUpdate.length > 0) {
    await prisma.$transaction(
      toUpdate.map(({ id, countries }) => prisma.job.update({ where: { id }, data: { countries } }))
    )
  }

  return toUpdate.length
}

async function main() {
  logger.info(`Running in ${DRY_RUN ? 'DRY RUN' : 'LIVE'} mode`)

  const countryCounts = new Map<string, number>()
  const unspecifiedSamples: UnspecifiedSample[] = []

  let cursor: string | undefined
  let totalScanned = 0
  let totalChanged = 0
  let batchNumber = 0

  while (true) {
    const jobs = await prisma.job.findMany({
      where: { deleted: false },
      select: { id: true, location: true, workSetup: true, countries: true },
      orderBy: { id: 'asc' },
      take: BATCH_SIZE,
      ...(cursor !== undefined ? { skip: 1, cursor: { id: cursor } } : {})
    })

    if (jobs.length === 0) break

    batchNumber++
    cursor = jobs[jobs.length - 1].id

    const changed = await processBatch(jobs, countryCounts, unspecifiedSamples)
    totalScanned += jobs.length
    totalChanged += changed

    logger.info(
      { batch: batchNumber, scanned: jobs.length, changed },
      'Batch processed'
    )
  }

  const countryTotals = Object.fromEntries(
    [...countryCounts.entries()].sort((a, b) => b[1] - a[1])
  )
  logger.info({ totalScanned, totalChanged, countryTotals }, 'Backfill complete')

  if (unspecifiedSamples.length > 0) {
    logger.info(
      { samples: unspecifiedSamples.map(({ location, countries }) => ({ location, countries })) },
      `Up to ${MAX_UNSPECIFIED_SAMPLES} UNSPECIFIED samples`
    )
  }

  if (DRY_RUN) {
    logger.info('DRY_RUN=true — nothing was written. Re-run with DRY_RUN=false to apply.')
  }
}

main()
  .catch((error) => {
    logger.error({ error }, 'Backfill failed')
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
