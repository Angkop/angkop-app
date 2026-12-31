import { Skeleton } from '@/components/ui/skeleton'
import { GAP_LIST_CLASS_NAME, GAP_ROW_CLASS_NAME } from './skill-gap-row'

const GAP_COUNT = 8

// Mirrors the report's list: one SkillGapRow per skill.
export function SkillGapsSkeleton() {
  return (
    <div className={GAP_LIST_CLASS_NAME}>
      {Array.from({ length: GAP_COUNT }, (_, index) => (
        <div key={index} className={GAP_ROW_CLASS_NAME}>
          <Skeleton className='h-4 w-5 shrink-0' />
          <div className='flex-1 space-y-2'>
            <Skeleton className='h-5 w-40' />
            <Skeleton className='h-4 w-48' />
          </div>
        </div>
      ))}
    </div>
  )
}
