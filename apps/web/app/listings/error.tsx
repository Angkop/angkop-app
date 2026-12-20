'use client'

import { useTranslations } from 'next-intl'
import { RouteError } from '@/components/route-error'

export default function ListingsError({ reset }: { error: Error; reset: () => void }) {
  const translate = useTranslations('common.routeErrors')
  return <RouteError title={translate('listings')} onReset={reset} />
}
