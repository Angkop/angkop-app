import { Skeleton } from '@/components/ui/skeleton'

// Mirrors SkillGapCard: the "Add <skill>" heading, then a divided list of course rows.
export function SkillGapsSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: 2 }, (_, gapIndex) => (
        <div key={gapIndex} className="rounded-lg border border-border p-4">
          <div className="flex items-center gap-2">
            <Skeleton className="size-4 shrink-0 rounded" />
            <Skeleton className="h-4 w-32" />
          </div>
          <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
            {Array.from({ length: 2 }, (_, courseIndex) => (
              <div key={courseIndex} className="flex items-center gap-3 rounded-lg border border-border p-2.5">
                <Skeleton className="size-14 shrink-0" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
