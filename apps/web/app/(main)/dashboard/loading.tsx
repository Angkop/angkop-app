import { useTranslations } from 'next-intl'
import { PageHeader } from '@/components/page-header'
import { DashboardSkeleton } from '@/modules/dashboard-page/components/dashboard-skeleton'

export default function Loading() {
  const translate = useTranslations('dashboard')

  return (
    <div>
      <PageHeader title={translate('title')} />
      <DashboardSkeleton />
    </div>
  )
}
