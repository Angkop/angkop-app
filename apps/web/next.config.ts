import type { NextConfig } from 'next'

const IS_DEV = process.env.NODE_ENV !== 'production'

// Origins the browser is allowed to talk to. Kept to exactly what the app calls, so an injected
// script has nowhere to send a stolen session token.
function originOf(url: string | undefined, fallback: string): string {
  try {
    return new URL(url ?? fallback).origin
  } catch {
    return new URL(fallback).origin
  }
}

const API_ORIGIN = originOf(process.env.NEXT_PUBLIC_API_URL, 'http://localhost:4000')
const SUPABASE_ORIGIN = originOf(process.env.NEXT_PUBLIC_SUPABASE_URL, 'https://supabase.co')

// 'unsafe-inline' on script-src: Next.js streams inline <script> chunks, and the alternative (a
// per-request nonce from middleware) forces every page to render dynamically. React escapes all
// rendered text and the app has no dangerouslySetInnerHTML, so the main value here is
// connect-src: even an injected script can only reach our own API and Supabase.
// 'wasm-unsafe-eval' lets the resume builder's PDF layout engine (yoga, in @react-pdf/renderer)
// compile its WebAssembly. It does not allow eval() of JavaScript.
// Dev additionally needs 'unsafe-eval' (React Refresh) and ws: (hot reload).
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${IS_DEV ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://i.ytimg.com",
  "font-src 'self' data:",
  `connect-src 'self' ${API_ORIGIN} ${SUPABASE_ORIGIN}${IS_DEV ? ' ws:' : ''}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'"
].join('; ')

const SECURITY_HEADERS = [
  { key: 'Content-Security-Policy', value: CONTENT_SECURITY_POLICY },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' }
]

const nextConfig: NextConfig = {
  images: {
    // YouTube thumbnail CDN — course detail dialogs show thumbnails for courses the
    // YouTube Data API fallback surfaces (see ml/app/data/course_index.py).
    remotePatterns: [{ protocol: 'https', hostname: 'i.ytimg.com' }]
  },
  async headers() {
    return [{ source: '/:path*', headers: SECURITY_HEADERS }]
  }
}

export default nextConfig
