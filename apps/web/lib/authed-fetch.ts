import { getStoredToken } from './auth'
import { supabaseClient } from './supabase-client'

// The current access token, refreshed first if it has expired (Supabase does that inside
// getSession). The copy in localStorage can lag behind: after a laptop wakes up it still holds the
// old token until the refresh lands.
async function getAccessToken(): Promise<string | null> {
  if (typeof window === 'undefined') return null
  try {
    const { data } = await supabaseClient.auth.getSession()
    return data.session?.access_token ?? null
  } catch {
    return getStoredToken()
  }
}

function withToken(init: RequestInit | undefined, token: string | null): RequestInit {
  const headers = new Headers(init?.headers)
  if (token) headers.set('authorization', `Bearer ${token}`)
  return { ...init, headers }
}

// fetch as the signed-in user, for GraphQL and the REST routes. A rejected token is refreshed and
// the request sent once more, so an expired session never surfaces as a failed save.
export async function authedFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const token = await getAccessToken()
  const response = await fetch(input, withToken(init, token))
  if (response.status !== 401 || !token) return response

  const { data } = await supabaseClient.auth.refreshSession()
  const refreshed = data.session?.access_token
  return refreshed ? fetch(input, withToken(init, refreshed)) : response
}
