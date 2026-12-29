// Builds the production browser extension from apps/extension: `pnpm build:extension`.
//
// Output, neither of which is committed or edited by hand:
//   apps/extension/dist/angkop            load this with "Load unpacked" to test it
//   apps/extension/dist/angkop-<v>.zip    upload this to the Chrome Web Store
//
// apps/extension itself stays the local version. Only src/config.js and manifest.json differ.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const LOCAL_WEB_URL = 'http://localhost:3000'
const LOCAL_API_URL = 'http://localhost:4000'

const PRODUCTION_CONFIG = {
  webUrl: 'https://angkop-app.vercel.app',
  apiUrl: 'https://angkop-server.onrender.com',
  // Chrome stops an extension's service worker when one request takes over 30 seconds, so a server
  // waking from sleep is given several shorter tries instead of one long one.
  requestTimeoutMs: 25000,
  readAttempts: 3
}
const PRODUCTION_NAME = 'Angkop Job Match'
const PRODUCTION_DESCRIPTION =
  'See how well a job matches your Angkop profile, right on Greenhouse, Lever, Ashby and Workable job pages.'
const MAX_DESCRIPTION_LENGTH = 132
const SHIPPED = ['icons', 'popup', 'src']

const extensionDir = join(dirname(fileURLToPath(import.meta.url)), '../apps/extension')
const distDir = join(extensionDir, 'dist')
const outputDir = join(distDir, 'angkop')

function fail(message) {
  process.stderr.write(`${message}\n`)
  process.exit(1)
}

if (PRODUCTION_DESCRIPTION.length > MAX_DESCRIPTION_LENGTH) {
  fail(`The description is over the store's ${MAX_DESCRIPTION_LENGTH} character limit.`)
}

rmSync(distDir, { recursive: true, force: true })
mkdirSync(outputDir, { recursive: true })
for (const folder of SHIPPED) {
  cpSync(join(extensionDir, folder), join(outputDir, folder), {
    recursive: true,
    filter: (source) => !source.endsWith('.DS_Store')
  })
}

writeFileSync(
  join(outputDir, 'src/config.js'),
  `globalThis.ANGKOP_CONFIG = ${JSON.stringify(PRODUCTION_CONFIG, null, 2)}\n`
)

const manifest = JSON.parse(
  readFileSync(join(extensionDir, 'manifest.json'), 'utf8')
    .replaceAll(LOCAL_WEB_URL, PRODUCTION_CONFIG.webUrl)
    .replaceAll(LOCAL_API_URL, PRODUCTION_CONFIG.apiUrl)
)
manifest.name = PRODUCTION_NAME
manifest.description = PRODUCTION_DESCRIPTION
writeFileSync(join(outputDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)

for (const entry of readdirSync(outputDir, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !/\.(js|json|html)$/.test(entry.name)) continue
  const file = join(entry.parentPath, entry.name)
  if (/localhost|127\.0\.0\.1/.test(readFileSync(file, 'utf8'))) fail(`${file} still mentions a local address.`)
}

// Run inside the folder, because the store needs manifest.json at the root of the ZIP.
const zipName = `angkop-${manifest.version}.zip`
execFileSync('zip', ['-qr', join('..', zipName), '.'], { cwd: outputDir })

process.stdout.write(
  `Built ${manifest.name} ${manifest.version} for ${PRODUCTION_CONFIG.webUrl}\n` +
    `  Load unpacked: apps/extension/dist/angkop\n  Store upload:  apps/extension/dist/${zipName}\n`
)
