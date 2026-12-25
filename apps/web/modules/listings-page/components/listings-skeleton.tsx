import { Skeleton } from '@/components/ui/skeleton'

export function ListingsSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Skeleton className="h-9 w-full rounded-md border border-border sm:w-64" />
          <Skeleton className="h-9 w-full rounded-md border border-border sm:w-40" />
          <Skeleton className="h-9 w-full rounded-md border border-border sm:w-48" />
        </div>
        <Skeleton className="h-4 w-16 rounded" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="h-28 rounded-lg border border-border" />
        ))}
      </div>
    </div>
  )
}
