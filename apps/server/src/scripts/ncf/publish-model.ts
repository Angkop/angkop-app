// Makes a newly trained model the one Angkop uses: uploads it to Supabase Storage under its own
// version, points current.json at it, waits for the ML service to pick it up, then clears the cached
// scores the old model gave. Does nothing when train_ncf.py decided against publishing.
//
// To go back to an earlier model, edit current.json in the bucket to name its version.
//
//   pnpm ncf:publish <folder> <version>                  (dry run: reports only)
//   DRY_RUN=false pnpm ncf:publish <folder> <version>    (really publishes)
import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { logger } from '../../lib/logger'
import { prisma } from '../../lib/prisma'
import { invalidateMatchScoresForUser, redis } from '../../lib/redis'
import { NCF_RELOAD_WAIT_MS, NCF_WEIGHTS_BUCKET } from './constants'

const DRY_RUN = process.env.DRY_RUN !== 'false'
// The same rule as the ML service's.
const VERSION_PATTERN = /^[0-9A-Za-z-]{1,64}$/
const UPLOAD_TIMEOUT_MS = 30_000

async function upload(name: string, body: Buffer | string, contentType: string): Promise<void> {
  const { SUPABASE_URL, SUPABASE_SERVICE_KEY } = process.env
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_KEY are required')
  const response = await fetch(`${SUPABASE_URL}/storage/v1/object/${NCF_WEIGHTS_BUCKET}/${name}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
      'Content-Type': contentType,
      'Cache-Control': 'max-age=0',
      'x-upsert': 'true'
    },
    body: typeof body === 'string' ? body : new Uint8Array(body),
    signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS)
  })
  if (!response.ok) throw new Error(`Uploading ${name} failed with status ${response.status}`)
}

async function main() {
  const [folder, version] = process.argv.slice(2)
  if (!folder || !version || !VERSION_PATTERN.test(version)) {
    throw new Error('Usage: pnpm ncf:publish <folder> <version> (letters, digits and dashes)')
  }
  const report = JSON.parse(await readFile(join(folder, 'report.json'), 'utf8')) as { publish: boolean; reason: string }
  if (!report.publish) {
    logger.info(`Keeping the current model: the new one ${report.reason}`)
    return
  }

  const [weights, mappings] = await Promise.all([
    readFile(join(folder, 'ncf.pt')),
    readFile(join(folder, 'id_mappings.json'))
  ])
  if (DRY_RUN) {
    logger.info({ version }, 'DRY RUN: this model would be published')
    return
  }

  await upload(`versions/${version}/ncf.pt`, weights, 'application/octet-stream')
  await upload(`versions/${version}/id_mappings.json`, mappings, 'application/json')
  // Last, so the ML service never sees a version that isn't complete.
  await upload('current.json', JSON.stringify({ version }), 'application/json')
  logger.info({ version }, 'Published the model, waiting for the ML service to load it')

  await sleep(NCF_RELOAD_WAIT_MS)
  const users = await prisma.user.findMany({ where: { deleted: false }, select: { id: true } })
  for (const { id } of users) await invalidateMatchScoresForUser(id)
  logger.info({ users: users.length }, 'Cleared cached match scores')
}

main()
  .catch((error) => {
    logger.error({ error }, 'Publishing failed')
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
    redis.disconnect()
  })
