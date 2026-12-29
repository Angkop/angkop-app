import { Skeleton } from '@/components/ui/skeleton'

const SECTION_COUNT = 8
const STAT_COUNT = 3

// Mirrors the view-mode profile: ProfileHeader, the StatStrip, then the sections accordion
// with About open.
export function ProfileSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading profile">
      <div className="flex items-start gap-4">
        <Skeleton className="size-16 shrink-0 rounded-full" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64 max-w-full" />
          <Skeleton className="h-4 w-56 max-w-full" />
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Skeleton className="h-9 w-32" />
        <Skeleton className="h-9 w-36" />
        <Skeleton className="h-9 w-36" />
      </div>

      <div className="mt-4 grid grid-cols-2 divide-y divide-border rounded-lg border border-border sm:flex sm:grid-cols-none sm:divide-x sm:divide-y-0">
        {Array.from({ length: STAT_COUNT }, (_, index) => (
          <div key={index} className="space-y-2 p-4 sm:flex-1">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-6 w-10" />
          </div>
        ))}
      </div>

      <div className="mt-4 divide-y divide-border rounded-lg border border-border px-5">
        {Array.from({ length: SECTION_COUNT }, (_, index) => (
          <div key={index} className="py-4">
            <Skeleton className="h-4 w-28" />
            {index === 0 ? (
              <div className="mt-4 space-y-2">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-5/6" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  )
}
