import { Skeleton } from '@/components/ui/skeleton'

const ROW_COUNT = 6

// Mirrors ListingRow: title, company line, facts line, then skills and the added date, with the
// save button on the right. Used on its own while a filter change loads.
export function ListingRowsSkeleton() {
  return (
    <ul aria-hidden="true" className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
      {Array.from({ length: ROW_COUNT }, (_, index) => (
        <li key={index} className="flex gap-3 px-4 py-4 sm:gap-4 sm:px-5">
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-1/3" />
            </div>
            <Skeleton className="h-4 w-1/2" />
            <div className="flex flex-wrap items-center gap-1.5">
              <Skeleton className="h-5 w-16 rounded-full" />
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-5 w-14 rounded-full" />
              <Skeleton className="ml-1.5 h-3 w-32" />
            </div>
          </div>
          <Skeleton className="size-9 shrink-0" />
        </li>
      ))}
    </ul>
  )
}

// The whole browser area: the filter bar and count, then the rows.
export function ListingsSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Skeleton className="h-9 w-full rounded-md sm:w-72" />
          <div className="flex gap-2">
            <Skeleton className="h-9 w-24 rounded-md" />
            <Skeleton className="h-9 w-20 rounded-md" />
            <Skeleton className="h-9 w-20 rounded-md" />
          </div>
        </div>
        <Skeleton className="h-4 w-20" />
      </div>
      <ListingRowsSkeleton />
    </div>
  )
}
