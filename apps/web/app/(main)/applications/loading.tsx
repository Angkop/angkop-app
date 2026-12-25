import { PageHeader } from '@/components/page-header'
import { ApplicationsSkeleton } from '@/modules/applications-page/components/applications-skeleton'

export default function Loading() {
  return (
    <div>
      <PageHeader title="Applications" description="Move each saved job from saved to offer. Drag a card by its handle to change its stage." />
      <ApplicationsSkeleton />
    </div>
  )
}
