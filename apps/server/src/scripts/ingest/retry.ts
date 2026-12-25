import { sleep } from './http'

// Retries a call that fails because a dependency briefly went away (the ML service restarting
// under `uvicorn --reload` takes ~8 seconds), waiting `delayMs`, then twice that, and so on.
export async function withRetry<T>(call: () => Promise<T>, attempts = 3, delayMs = 4000): Promise<T> {
  let lastError: unknown = null
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (attempt > 0) await sleep(delayMs * attempt)
    try {
      return await call()
    } catch (error) {
      lastError = error
    }
  }
  throw lastError
}
