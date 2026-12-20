import { Skeleton } from '@/components/ui/skeleton'

export function SkillGapsSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: 2 }, (_, index) => (
        <Skeleton key={index} className="h-44 rounded-lg border border-border" />
      ))}
    </div>
  )
}
