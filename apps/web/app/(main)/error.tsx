'use client'

import { useTranslations } from 'next-intl'
import { RouteError } from '@/components/route-error'

export default function MainError({ reset }: { error: Error; reset: () => void }) {
  const translate = useTranslations('common.routeErrors')
  return <RouteError title={translate('page')} onReset={reset} />
}
