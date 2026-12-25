'use client'

import { useCallback } from 'react'

// Asks Google for a short-lived token that can only send email, at the moment the user approves
// sending an application. This is incremental consent: sign-in never asks for Gmail, and Google
// only shows the consent screen the first time (later sends reuse the grant without a prompt).
// The token goes to the server with that one send and is never stored here.

const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client'
const GMAIL_SEND_SCOPE = 'https://www.googleapis.com/auth/gmail.send'
// The server checks the token belongs to the signed-in user's own account, which needs the email.
const EMAIL_SCOPE = 'https://www.googleapis.com/auth/userinfo.email'
const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? ''

type TokenResponse = {
  access_token?: string
  scope?: string
  error?: string
  error_description?: string
}

type TokenClient = {
  requestAccessToken: (overrides?: { login_hint?: string }) => void
}

type GoogleOAuth2 = {
  initTokenClient: (config: {
    client_id: string
    scope: string
    include_granted_scopes: boolean
    login_hint?: string
    callback: (response: TokenResponse) => void
    error_callback?: (error: { type?: string; message?: string }) => void
  }) => TokenClient
  hasGrantedAllScopes: (response: TokenResponse, ...scopes: string[]) => boolean
}

declare global {
  interface Window {
    google?: { accounts?: { oauth2?: GoogleOAuth2 } }
  }
}

let scriptPromise: Promise<GoogleOAuth2> | null = null

// Loaded on first use only: most visits to the page never send anything.
function loadGoogleIdentity(): Promise<GoogleOAuth2> {
  const ready = window.google?.accounts?.oauth2
  if (ready) return Promise.resolve(ready)
  if (!scriptPromise) {
    scriptPromise = new Promise<GoogleOAuth2>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = GIS_SCRIPT_SRC
      script.async = true
      script.onload = () => {
        const oauth2 = window.google?.accounts?.oauth2
        if (oauth2) resolve(oauth2)
        else reject(new Error('Google sign-in did not load. Check your connection and try again.'))
      }
      script.onerror = () => {
        scriptPromise = null
        reject(new Error('Google sign-in did not load. Check your connection and try again.'))
      }
      document.head.appendChild(script)
    })
  }
  return scriptPromise
}

export function useGmailSendToken() {
  const isConfigured = GOOGLE_CLIENT_ID.length > 0

  // Call when the draft view opens. Browsers only allow the Google window right after a click, so
  // the script must already be loaded by the time the user presses Send.
  const preload = useCallback(() => {
    if (!GOOGLE_CLIENT_ID) return
    loadGoogleIdentity().catch(() => {
      // requestToken reports the failure if the user goes on to send.
    })
  }, [])

  const requestToken = useCallback(async (loginHint?: string): Promise<string> => {
    if (!GOOGLE_CLIENT_ID) {
      throw new Error('Sending through Gmail is not set up yet.')
    }
    const oauth2 = await loadGoogleIdentity()
    return new Promise<string>((resolve, reject) => {
      const client = oauth2.initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: `${GMAIL_SEND_SCOPE} ${EMAIL_SCOPE}`,
        include_granted_scopes: true,
        login_hint: loginHint,
        callback: (response) => {
          if (response.error || !response.access_token) {
            reject(new Error('Google did not grant permission to send email. Nothing was sent.'))
            return
          }
          if (!oauth2.hasGrantedAllScopes(response, GMAIL_SEND_SCOPE)) {
            reject(new Error('Allow Angkop to send email on your behalf to send this application. Nothing was sent.'))
            return
          }
          resolve(response.access_token)
        },
        error_callback: (error) => {
          reject(
            new Error(
              error.type === 'popup_closed'
                ? 'The Google window was closed. Nothing was sent.'
                : 'Could not open the Google window. Allow pop-ups for this site and try again.'
            )
          )
        }
      })
      client.requestAccessToken()
    })
  }, [])

  return { isConfigured, preload, requestToken }
}
