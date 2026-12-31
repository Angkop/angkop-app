import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { AppApolloProvider } from '@/providers/apollo-provider'
import { AuthSyncProvider } from '@/providers/auth-sync-provider'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { WebAnalytics } from '@/components/web-analytics'
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from '@/constants/site'
import './globals.css'

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin']
})

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  // No title or description here: each page's own are used for its link preview.
  openGraph: { type: 'website', siteName: SITE_NAME, locale: 'en_PH' },
  twitter: { card: 'summary_large_image' }
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang='en' className={`${inter.variable} h-full antialiased`}>
      <body className='min-h-full flex flex-col'>
        <AuthSyncProvider>
          <AppApolloProvider>
            <TooltipProvider>{children}</TooltipProvider>
          </AppApolloProvider>
        </AuthSyncProvider>
        <Toaster />
        <WebAnalytics />
      </body>
    </html>
  )
}
