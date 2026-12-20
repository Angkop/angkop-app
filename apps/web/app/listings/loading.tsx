import { useTranslations } from 'next-intl'
import { PageHeader } from '@/components/page-header'
import { ListingsSkeleton } from '@/modules/listings-page/components/listings-skeleton'

export default function Loading() {
  const translate = useTranslations('listings')

  return (
    <div>
      <PageHeader
        title={translate('title')}
        description={translate('description')}
      />
      <ListingsSkeleton />
    </div>
  )
}
