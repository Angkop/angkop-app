import { USER_AGENT } from '../ingest/constants'
import { COURSE_FETCH_TIMEOUT_MS } from './constants'

export async function fetchCatalog(url: string, accept = 'application/json'): Promise<Response> {
  const response = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: accept },
    signal: AbortSignal.timeout(COURSE_FETCH_TIMEOUT_MS)
  })
  if (!response.ok) throw new Error(`${new URL(url).host} responded with status ${response.status}`)
  return response
}
