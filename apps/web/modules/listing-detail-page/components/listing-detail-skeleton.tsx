import { Skeleton } from '@/components/ui/skeleton'

// Mirrors ListingDetailPage: the header band, then the posting beside the facts sidebar (which
// comes first on phones, as on the real page).
export function ListingDetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading job">
      <div className="mb-10 border-b border-border pb-10">
        <div className="flex items-center gap-3">
          <Skeleton className="size-7" />
          <Skeleton className="h-4 w-32" />
        </div>
        <Skeleton className="mt-6 h-10 w-3/4" />
        <Skeleton className="mt-4 h-5 w-1/2" />
      </div>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-8 lg:order-2">
          <div className="rounded-lg border border-border p-5">
            <Skeleton className="h-3 w-12" />
            <Skeleton className="mt-2 h-7 w-44" />
            <div className="mt-5 space-y-4 border-t border-border pt-5">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="flex gap-3">
                  <Skeleton className="size-4 shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-4 w-32" />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-5 space-y-2 border-t border-border pt-5">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          </div>
          <div className="space-y-3">
            <Skeleton className="h-4 w-40" />
            <div className="flex flex-wrap gap-1.5">
              <Skeleton className="h-5 w-16 rounded-full" />
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-5 w-14 rounded-full" />
            </div>
          </div>
        </div>

        <div className="min-w-0 lg:order-1">
          <Skeleton className="h-7 w-40" />
          {/* The description's categories all start collapsed, so only their header rows show. */}
          <div className="mt-4">
            {Array.from({ length: 6 }, (_, section) => (
              <div key={section} className="flex items-center justify-between border-b border-border py-4">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="size-4" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
