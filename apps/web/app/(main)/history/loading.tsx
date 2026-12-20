import { PageHeader } from '@/components/page-header'
import { HistorySkeleton } from '@/modules/history-page/components/history-skeleton'

export default function Loading() {
  return (
    <div>
      <PageHeader title='History' description='Everything you have done on Angkop, and how far you have come.' />
      <HistorySkeleton />
    </div>
  )
}
