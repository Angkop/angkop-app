import { useTranslations } from 'next-intl'
import { PageHeader } from '@/components/page-header'
import { HistorySkeleton } from '@/modules/history-page/components/history-skeleton'

export default function Loading() {
  const translate = useTranslations('history')

  return (
    <div>
      <PageHeader title={translate('title')} description={translate('description')} />
      <HistorySkeleton />
    </div>
  )
}
