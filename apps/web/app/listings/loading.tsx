import { PageHeader } from '@/components/page-header'
import { ListingsSkeleton } from '@/modules/listings-page/components/listings-skeleton'
import { LISTINGS_DESCRIPTION, LISTINGS_TITLE } from '@/modules/listings-page/constants'

export default function Loading() {
  return (
    <div>
      <PageHeader title={LISTINGS_TITLE} description={LISTINGS_DESCRIPTION} />
      <ListingsSkeleton />
    </div>
  )
}
