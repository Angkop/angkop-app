import { useEffect, useState } from 'react'
import { getStoredToken } from '@/lib/auth'

// Whether a session token is stored. Starts false to match the server-rendered pass (there is no
// localStorage there) and is set from an effect, so the first client render matches the server's
// and React doesn't flag a hydration mismatch. Same approach as AppShell's isAuthenticated.
export function useIsSignedIn(): boolean {
  const [isSignedIn, setIsSignedIn] = useState(false)
  useEffect(() => {
    setIsSignedIn(Boolean(getStoredToken()))
  }, [])
  return isSignedIn
}
