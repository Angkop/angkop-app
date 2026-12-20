import { useTranslations } from 'next-intl'
import { PageHeader } from '@/components/page-header'
import { AllMatchesSkeleton } from '@/modules/all-matches-page/components/all-matches-skeleton'

export default function Loading() {
  const translate = useTranslations('matches.all')

  return (
    <div>
      <PageHeader title={translate('title')} description={translate('description')} />
      <AllMatchesSkeleton />
    </div>
  )
}
