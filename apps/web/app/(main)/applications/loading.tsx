import { useTranslations } from 'next-intl'
import { PageHeader } from '@/components/page-header'
import { ApplicationsSkeleton } from '@/modules/applications-page/components/applications-skeleton'

export default function Loading() {
  const translate = useTranslations('applications')

  return (
    <div>
      <PageHeader title={translate('title')} description={translate('description')} />
      <ApplicationsSkeleton />
    </div>
  )
}
