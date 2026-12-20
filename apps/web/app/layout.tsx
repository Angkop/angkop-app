import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { getLocale, getMessages, getTranslations } from 'next-intl/server'
import { AppApolloProvider } from '@/providers/apollo-provider'
import { AuthSyncProvider } from '@/providers/auth-sync-provider'
import { IntlProvider } from '@/providers/intl-provider'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { getTextDirection } from '@/i18n/config'
import './globals.css'

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin']
})

export async function generateMetadata(): Promise<Metadata> {
  const translate = await getTranslations('metadata')
  return {
    title: translate('title'),
    description: translate('description')
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [locale, messages] = await Promise.all([getLocale(), getMessages()])

  return (
    <html
      lang={locale}
      dir={getTextDirection(locale)}
      className={`${inter.variable} h-full antialiased`}
    >
      <body className='min-h-full flex flex-col'>
        <IntlProvider locale={locale} messages={messages}>
          <AuthSyncProvider>
            <AppApolloProvider>
              <TooltipProvider>{children}</TooltipProvider>
            </AppApolloProvider>
          </AuthSyncProvider>
          <Toaster />
        </IntlProvider>
      </body>
    </html>
  )
}
