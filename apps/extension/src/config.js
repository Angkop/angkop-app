// The only settings that differ between the local and the production extension. This file is the
// local version. `pnpm build:extension` writes its own copy with the live addresses, so never put
// production values here.
globalThis.ANGKOP_CONFIG = {
  webUrl: 'http://localhost:3000',
  apiUrl: 'http://localhost:4000',
  requestTimeoutMs: 8000,
  // How many times a read is tried when the server doesn't answer in time.
  readAttempts: 1
}
