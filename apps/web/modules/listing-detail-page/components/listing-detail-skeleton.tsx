import { Skeleton } from '@/components/ui/skeleton'

export function ListingDetailSkeleton() {
  return (
    <div className="mx-auto max-w-2xl px-6 py-12">
      <Skeleton className="mb-6 h-4 w-28 rounded" />

      <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-7 w-3/4 rounded" />
            <Skeleton className="h-4 w-1/3 rounded" />
          </div>
          <Skeleton className="h-5 w-16 shrink-0 rounded-full" />
        </div>

        <Skeleton className="mt-4 h-16 rounded-lg" />
        <Skeleton className="mt-6 h-32 rounded-lg" />
        <div className="mt-6 flex flex-wrap gap-2">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-6 w-16 rounded-full" />
          ))}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <Skeleton className="h-4 w-48 rounded" />
        <Skeleton className="h-9 w-32 rounded-md" />
      </div>
    </div>
  )
}
