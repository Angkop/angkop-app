import { LoadingSkeleton } from '@/components/loading-skeleton'
import { Skeleton } from '@/components/ui/skeleton'

export function ApplicationsSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-24 rounded-lg border border-border" />
        ))}
      </div>
      <Skeleton className="h-9 w-56 border border-border" />
      <LoadingSkeleton rows={3} heightClassName="h-28" />
    </div>
  )
}
