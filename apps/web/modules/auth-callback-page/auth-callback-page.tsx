'use client'

import { useTranslations } from 'next-intl'
import { PageLoader } from '@/components/page-loader'
import { useRouteAfterSignIn } from './hooks/use-route-after-sign-in'

export function AuthCallbackPage() {
  const translate = useTranslations('login')
  useRouteAfterSignIn()

  return <PageLoader label={translate('callbackLoading')} />
}
