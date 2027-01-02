// Downloads the shared development secrets from Infisical into each service's env file.
// Replaces the whole file, so local-only values must live in Infisical or be added again.
// Setup: ONBOARDING.md, Step 4.
import { spawnSync } from 'node:child_process'
import { chmodSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

const ENV_FILES = [
  { path: '/server', file: 'apps/server/.env' },
  { path: '/web', file: 'apps/web/.env.local' },
  { path: '/ml', file: 'ml/.env' }
]

function fail(message) {
  process.stderr.write(`${message}\nNo env files were changed.\n`)
  process.exit(1)
}

function download(path) {
  // One fixed command string, because npm installs the CLI as a .cmd file on Windows and that
  // only runs through a shell.
  const result = spawnSync(`infisical export --env=dev --path=${path} --format=dotenv`, {
    cwd: ROOT,
    encoding: 'utf8',
    shell: true,
    stdio: ['ignore', 'pipe', 'pipe']
  })
  if (result.error || result.status !== 0) {
    fail(
      `Could not download ${path} from Infisical.\n${result.error?.message ?? result.stderr.trim()}\n` +
        'Check that the CLI is installed (npm install -g @infisical/cli), that you ran "infisical login", ' +
        'and that you were invited to the project.'
    )
  }
  const count = result.stdout.match(/^[A-Za-z_][A-Za-z0-9_]*=/gm)?.length ?? 0
  if (count === 0) fail(`Infisical returned no secrets for ${path}.`)
  return { content: result.stdout, count }
}

// Everything is downloaded before anything is written, so a failure never leaves a mix of old and
// new files.
const downloads = ENV_FILES.map(({ path, file }) => ({ file, ...download(path) }))

for (const { file, content, count } of downloads) {
  const target = join(ROOT, file)
  writeFileSync(target, content.endsWith('\n') ? content : `${content}\n`, { mode: 0o600 })
  chmodSync(target, 0o600)
  process.stdout.write(`Updated ${file} (${count} values)\n`)
}
